"""Prueba de extremo a extremo contra el sistema levantado con docker compose (criterio de salida de F1).

Carga los 3 casos UAT3 tal como los guarda hoy el navegador, los importa por la puerta de entrada,
confirma cada diagnóstico y comprueba la línea base congelada y que la base de datos los conserva.

    docker compose up -d --build
    python tools/e2e_uat3.py [--gateway http://localhost:8080]
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools/migration"))
from importers import import_local  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--gateway", default="http://localhost:8080")
gw = ap.parse_args().gateway
crm = httpx.Client(base_url=f"{gw}/api/crm", timeout=30)
capture = httpx.Client(base_url=f"{gw}/api/capture", timeout=30)

state = json.loads(subprocess.run(["node", str(ROOT / "tools/migration/export_uat3_state.cjs")],
                                  capture_output=True, text=True, check=True).stdout)
rep = import_local(state, crm, capture)
fails = [line for line in rep.lines if "✗" in line]

companies = {c["id"]: c["name"] for c in crm.get("/companies").json()}
print("\nResultado")
for e in state["engagements"]:
    eid = e["id"]
    cur = capture.get(f"/engagements/{eid}").json()
    if cur["status"] != "CONFIRMED":
        r = capture.post(f"/engagements/{eid}/confirm", json={"confirmed_by": {"role": "Responsable del proceso"}})
        if r.status_code != 200:
            fails.append(f"{eid}: no confirma · {r.text[:300]}")
            continue
    snaps = capture.get(f"/engagements/{eid}/snapshots").json()
    snap = capture.get(f"/engagements/{eid}/snapshots/{snaps[-1]['version']}").json()
    b = snap["baseline"]
    company = companies.get(snap["engagement"]["company_id"], "¿empresa no encontrada en el CRM?")
    if company.startswith("¿"):
        fails.append(f"{eid}: la empresa del expediente no está en el CRM")
    print(f"  {company} · {snap['process']['name']} · versión {snaps[-1]['version']}")
    for k, v in b.items():
        print(f"      {k}: {v}")
print("\nOK" if not fails else "\nFALLOS:\n  " + "\n  ".join(fails))
sys.exit(1 if fails else 0)
