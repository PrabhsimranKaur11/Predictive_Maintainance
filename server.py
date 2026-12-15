import io
import os
import time
import joblib
import numpy as np
import pandas as pd
import sklearn.compose._column_transformer as _ct
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

# Compatibility shim for scikit-learn < 1.7 pickles loaded on newer sklearn
if not hasattr(_ct, "_RemainderColsList"):
    class _RemainderColsList(list):
        pass
    _ct._RemainderColsList = _RemainderColsList

BUNDLE_PATH = os.environ.get("MODEL_BUNDLE_PATH", "pdm_bundle.pkl")
DEFAULT_FEATURES = [
    "Air temperature [K]",
    "Process temperature [K]",
    "Rotational speed [rpm]",
    "Torque [Nm]",
    "Tool wear [min]",
    "Type_encoded",
    "Temp_Difference",
    "Mechanical_Power",
    "Strain_Index",
]

bundle = joblib.load(BUNDLE_PATH) if os.path.exists(BUNDLE_PATH) else None
if isinstance(bundle, dict):
    MODEL = bundle.get("model")
    FEATURE_COLS = bundle.get("features", DEFAULT_FEATURES)
else:
    MODEL = bundle
    FEATURE_COLS = DEFAULT_FEATURES

STATE: dict = {
    "machines": [],
    "alerts": [],
    "clusters": [],
    "activity": [],
    "featureImportance": [],
    "rules": [],
    "recommendations": [],
    "qLearning": None,
    "modelStatus": {
        "modelName": "Random Forest Classifier (Saved Pipeline)",
        "status": "Connected" if MODEL is not None else "Not Evaluated",
        "classImbalanceStrategy": "class_weight='balanced'",
        "lastPredictionTimestamp": "Awaiting CSV upload",
        "totalPredictions": 0,
        "metrics": {
            "accuracy": None,
            "precision": None,
            "recall": None,
            "f1Score": None,
            "rocAuc": None,
        },
    },
}


def engineer_df(raw_df: pd.DataFrame) -> pd.DataFrame:
    work = raw_df.copy()
    type_map = {"L": 0, "M": 1, "H": 2}
    if "Type_encoded" not in work.columns:
        work["Type_encoded"] = (
            work["Type"].map(type_map).fillna(0).astype(int)
            if "Type" in work.columns
            else 0
        )
    if "Process temperature [K]" not in work.columns and "Temperature" in work.columns:
        t = work["Temperature"].astype(float)
        work["Process temperature [K]"] = np.where(t < 200, t + 273.15, t)
    if "Air temperature [K]" not in work.columns:
        work["Air temperature [K]"] = 298.15
    work["Temp_Difference"] = work["Process temperature [K]"] - work["Air temperature [K]"]
    work["Mechanical_Power"] = work["Torque [Nm]"] * (
        work["Rotational speed [rpm]"] * 2 * np.pi / 60
    )
    work["Strain_Index"] = work["Tool wear [min]"] * work["Torque [Nm]"]
    return work


def build_state_from_df(raw_df: pd.DataFrame, source_label: str) -> dict:
    if MODEL is None:
        raise HTTPException(status_code=500, detail="pdm_bundle.pkl not found on server.")

    work = engineer_df(raw_df)
    probs = MODEL.predict_proba(work[FEATURE_COLS])[:, 1] * 100

    idx_sorted = np.argsort(-probs)
    selected_idx = (
        np.concatenate([idx_sorted[:60], idx_sorted[-40:]])
        if len(idx_sorted) > 100
        else idx_sorted
    )
    selected_idx = np.unique(selected_idx)

    machines = []
    inv_type = {0: "L", 1: "M", 2: "H"}
    for rank_i, i in enumerate(selected_idx):
        prob = round(float(probs[i]), 1)
        torque = float(work["Torque [Nm]"].iloc[i])
        wear = float(work["Tool wear [min]"].iloc[i])
        tdiff = float(work["Temp_Difference"].iloc[i])
        temp_c = round(float(work["Process temperature [K]"].iloc[i]) - 273.15, 1)
        air_c = round(float(work["Air temperature [K]"].iloc[i]) - 273.15, 1)
        rpm = int(round(float(work["Rotational speed [rpm]"].iloc[i])))
        bq = (
            str(raw_df["Type"].iloc[i])
            if "Type" in raw_df.columns
            else inv_type.get(int(work["Type_encoded"].iloc[i]), "M")
        )
        mid = (
            str(raw_df["Product ID"].iloc[i])
            if "Product ID" in raw_df.columns
            else f"M-{int(i)+1:04d}"
        )

        action = "Continue Operation"
        if prob >= 30 or wear >= 180:
            action = (
                "Replace Tool"
                if wear >= 180
                else ("Inspect Coolant" if tdiff >= 11.2 else "Reduce Load")
            )

        history = [
            {
                "timestamp": f"{(11 - k):02d}:00",
                "temperatureC": round(temp_c - k * 0.1, 1),
                "rotationalSpeedRpm": int(rpm + k * 4),
                "torqueNm": round(max(5.0, torque - k * 0.3), 1),
                "toolWearMin": int(max(0, wear - k * 4)),
                "failureProbability": max(
                    1, min(99, round(prob * (0.6 + 0.4 * (11 - k) / 11)))
                ),
            }
            for k in range(11, -1, -1)
        ]

        machines.append(
            {
                "id": mid,
                "productId": mid,
                "name": f"Milling Unit {mid} (Tier {bq})",
                "buildQuality": bq if bq in ("L", "M", "H") else "M",
                "temperatureC": temp_c,
                "airTemperatureC": air_c,
                "rotationalSpeedRpm": rpm,
                "torqueNm": round(torque, 1),
                "toolWearMin": int(round(wear)),
                "failureProbability": prob,
                "previousRank": rank_i + 1,
                "status": "Critical"
                if prob >= 70
                else ("Warning" if prob >= 30 else "Healthy"),
                "riskLevel": "High"
                if prob >= 70
                else ("Medium" if prob >= 30 else "Low"),
                "cluster": "High Wear"
                if wear >= 180
                else ("High Load" if torque >= 52 else "Normal Operation"),
                "isAnomaly": prob >= 75,
                "lastUpdated": f"{source_label} • {time.strftime('%H:%M:%S')}",
                "recommendedAction": action,
                "history": history,
            }
        )

    machines.sort(key=lambda m: m["failureProbability"], reverse=True)

    feat_imp = []
    if hasattr(MODEL, "named_steps") and "rf" in MODEL.named_steps:
        rf_step = MODEL.named_steps["rf"]
        feat_imp = [
            {
                "feature": name,
                "importance": round(float(imp), 4),
                "description": "Random Forest Gini importance",
            }
            for name, imp in sorted(
                zip(FEATURE_COLS, rf_step.feature_importances_), key=lambda x: -x[1]
            )
        ]

    alerts = [
        {
            "id": f"ALT-{i+1}",
            "machineId": m["id"],
            "issue": f"Torque {m['torqueNm']} Nm, Tool Wear {m['toolWearMin']} min ({m['failureProbability']}% risk)",
            "severity": "Critical" if m["failureProbability"] >= 70 else "Warning",
            "timestamp": m["lastUpdated"],
            "recommendedAction": m["recommendedAction"],
        }
        for i, m in enumerate([x for x in machines if x["failureProbability"] >= 30][:6])
    ]

    recs = [
        {
            "id": f"REC-{i+1}",
            "machineId": m["id"],
            "riskLevel": m["riskLevel"],
            "detectedCondition": f"Wear {m['toolWearMin']} min | Torque {m['torqueNm']} Nm | Temp {m['temperatureC']} °C",
            "reason": "Predicted elevated failure probability from Random Forest telemetry inference.",
            "recommendedAction": m["recommendedAction"]
            if m["recommendedAction"] != "Continue Operation"
            else "Replace Tool",
            "priority": "Immediate" if m["failureProbability"] >= 70 else "High",
            "estimatedDowntimeMin": 15 if m["recommendedAction"] == "Replace Tool" else 10,
            "status": "Pending",
        }
        for i, m in enumerate(
            [x for x in machines if x["recommendedAction"] != "Continue Operation"][:8]
        )
    ]

    clusters = []
    for regime, color in [
        ("Normal Operation", "#10B981"),
        ("High Load", "#F59E0B"),
        ("High Wear", "#EF4444"),
    ]:
        sub = [m for m in machines if m["cluster"] == regime]
        if sub:
            clusters.append(
                {
                    "regime": regime,
                    "machineCount": len(sub),
                    "avgTemperatureC": round(
                        float(np.mean([x["temperatureC"] for x in sub])), 1
                    ),
                    "avgSpeedRpm": int(
                        round(np.mean([x["rotationalSpeedRpm"] for x in sub]))
                    ),
                    "avgTorqueNm": round(
                        float(np.mean([x["torqueNm"] for x in sub])), 1
                    ),
                    "avgToolWearMin": int(
                        round(np.mean([x["toolWearMin"] for x in sub]))
                    ),
                    "failureRatePercent": round(
                        float(np.mean([x["failureProbability"] for x in sub])), 1
                    ),
                    "color": color,
                }
            )

    n_buckets = 10
    chunk = max(1, len(probs) // n_buckets)
    activity = []
    for b in range(n_buckets):
        sl = probs[b * chunk : (b + 1) * chunk]
        if len(sl) == 0:
            continue
        activity.append(
            {
                "date": f"Batch {b + 1}",
                "normalActivity": int((sl < 50).sum()),
                "highRiskActivity": int((sl >= 50).sum()),
            }
        )

    top_m = machines[0] if machines else None
    high_wear_cnt = sum(1 for m in machines if m["toolWearMin"] >= 180)
    early_wear_cnt = sum(1 for m in machines if m["toolWearMin"] >= 150)
    crit_cnt = sum(1 for m in machines if m["failureProbability"] >= 70)

    return {
        "machines": machines,
        "alerts": alerts,
        "clusters": clusters,
        "activity": activity,
        "featureImportance": feat_imp,
        "rules": [],
        "recommendations": recs,
        "qLearning": {
            "machineId": top_m["id"] if top_m else "N/A",
            "currentToolWearMin": top_m["toolWearMin"] if top_m else 0,
            "currentFailureRiskPercent": top_m["failureProbability"] if top_m else 0,
            "experimentalThresholdMin": 180,
            "recommendedDecision": "Replace Cutting Tool (Action 1)"
            if (top_m and top_m["toolWearMin"] >= 180)
            else "Continue Operation (Action 0)",
            "downtimeComparison": {
                "earlyReplacementCostUsd": max(15, early_wear_cnt * 15),
                "optimalPolicyCostUsd": max(15, high_wear_cnt * 15),
                "excessiveWearCostUsd": max(100, crit_cnt * 100),
            },
            "isDemoPolicy": False,
        },
        "modelStatus": {
            "modelName": "Random Forest Classifier (Saved Pipeline)",
            "status": "Connected",
            "classImbalanceStrategy": "class_weight='balanced'",
            "lastPredictionTimestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
            "totalPredictions": len(raw_df),
            "metrics": STATE["modelStatus"]["metrics"],
        },
    }


app = FastAPI(title="Predictive Maintenance API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class SimPayload(BaseModel):
    temperatureC: float
    airTemperatureC: float
    rotationalSpeedRpm: float
    torqueNm: float
    toolWearMin: float
    buildQuality: str


@app.get("/api/machines")
def get_machines():
    return STATE["machines"]


@app.get("/api/machines/{machine_id}")
def get_machine(machine_id: str):
    for m in STATE["machines"]:
        if m["id"] == machine_id:
            return m
    raise HTTPException(status_code=404, detail="Machine not found")


@app.get("/api/analytics")
def get_analytics():
    return {
        "operatingActivity": STATE["activity"],
        "alerts": STATE["alerts"],
        "clusters": STATE["clusters"],
        "featureImportance": STATE["featureImportance"],
        "modelStatus": STATE["modelStatus"],
    }


@app.get("/api/association-rules")
def get_rules():
    return STATE["rules"]


@app.get("/api/recommendations")
def get_recommendations():
    return {"recommendations": STATE["recommendations"], "qLearning": STATE["qLearning"]}


@app.post("/api/simulate")
def api_simulate(payload: SimPayload):
    if MODEL is None:
        raise HTTPException(status_code=500, detail="pdm_bundle.pkl not loaded")
    row = pd.DataFrame(
        [
            {
                "Type": payload.buildQuality,
                "Air temperature [K]": payload.airTemperatureC + 273.15,
                "Process temperature [K]": payload.temperatureC + 273.15,
                "Rotational speed [rpm]": payload.rotationalSpeedRpm,
                "Torque [Nm]": payload.torqueNm,
                "Tool wear [min]": payload.toolWearMin,
            }
        ]
    )
    work = engineer_df(row)
    prob = float(MODEL.predict_proba(work[FEATURE_COLS])[0, 1]) * 100
    return {"failureProbability": round(prob, 1)}


@app.post("/api/upload")
async def api_upload(file: UploadFile = File(...)):
    global STATE
    content = await file.read()
    new_df = pd.read_csv(io.BytesIO(content))
    STATE = build_state_from_df(new_df, f"Uploaded: {file.filename}")
    return {
        "isDemoResult": False,
        "analyzedAt": time.strftime("%H:%M:%S"),
        "totalRecords": len(new_df),
        "predictedFailures": sum(
            1 for m in STATE["machines"] if m["failureProbability"] >= 50
        ),
        "anomaliesDetected": sum(1 for m in STATE["machines"] if m["isAnomaly"]),
        "machines": STATE["machines"],
        "rules": STATE["rules"],
        "recommendations": STATE["recommendations"],
    }


if os.path.isdir("dist"):
    app.mount("/", StaticFiles(directory="dist", html=True), name="static")
