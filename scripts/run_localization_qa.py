#!/usr/bin/env python3
"""Run the four-language browser flow in a disposable Compose project."""
import base64
import os
import pathlib
import secrets
import subprocess
import time
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
ENV = os.environ.copy()
ENV.update(
    QA_DB_PASSWORD=secrets.token_hex(32),
    QA_ENCRYPTION_KEY=base64.urlsafe_b64encode(secrets.token_bytes(32)).decode(),
    QA_BACKUP_KEY=base64.urlsafe_b64encode(secrets.token_bytes(32)).decode(),
    QA_PORT="18088",
)
COMPOSE = ["docker", "compose", "-p", "sgancia-i18n-qa", "-f", "compose.qa.yml"]


def run(args):
    subprocess.run(args, cwd=ROOT, env=ENV, check=True)


existing = subprocess.check_output(COMPOSE + ["ps", "-a", "-q"], cwd=ROOT, env=ENV, text=True)
if existing.strip():
    raise SystemExit("QA localizzazione già presente: non viene sovrascritta")

seed = """from app.db import SessionLocal
from app.models import User,Instance,Group,Participant
from app.security import passwords
with SessionLocal() as db:
 u=User(id='qa-owner',email='qa@example.org',name='Sgancia QA',password_hash=passwords.hash('qa-password-long'),admin=True);db.add(u);db.flush()
 db.add(Instance(id=1,gate_hash=passwords.hash('qa-installation-gate'),superadmin_id=u.id))
 g=Group(id='qa-group',name='Prova localizzazione',currency='EUR',owner_id=u.id);db.add(g);db.flush()
 db.add(Participant(id='qa-one',group_id=g.id,user_id=u.id,name='Sgancia QA',role='owner'));db.commit()
"""
try:
    run(COMPOSE + ["up", "-d", "api", "worker"])
    run(COMPOSE + ["exec", "-T", "api", "python", "-c", seed])
    for _ in range(40):
        try:
            if urllib.request.urlopen("http://localhost:18088/health/ready", timeout=2).status == 200:
                break
        except (OSError, ValueError):
            time.sleep(1)
    else:
        raise SystemExit("Compose QA non pronta")
    run(["node", "frontend/e2e/localization-compose.mjs"])
finally:
    subprocess.run(COMPOSE + ["down", "-v", "--remove-orphans"], cwd=ROOT, env=ENV, check=False)
