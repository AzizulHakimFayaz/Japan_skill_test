"""
One-click cPanel UAPI deployer for Gakkou No Shiken (Backend & Frontend).
Reads credentials strictly from gitignored `.env.cpanel`:
  CPANEL_HOST=https://ultra.webfastdns.com:2083
  CPANEL_USER=gakkouno
  CPANEL_API_TOKEN=...

Usage:
  python deploy_cpanel.py backend
  python deploy_cpanel.py frontend
  python deploy_cpanel.py all
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request
import uuid

ROOT = os.path.dirname(os.path.abspath(__file__))
ENV_FILE = os.path.join(ROOT, '.env.cpanel')


def load_env():
    cfg = {}
    if not os.path.isfile(ENV_FILE):
        raise SystemExit("ERROR: .env.cpanel not found. Create it with CPANEL_HOST, CPANEL_USER, CPANEL_API_TOKEN.")
    with open(ENV_FILE, 'r', encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith('#') or '=' not in line:
                continue
            k, v = line.split('=', 1)
            cfg[k.strip()] = v.strip().strip('"').strip("'")
    token = cfg.get('CPANEL_API_TOKEN', '')
    if not token or token == 'PASTE_YOUR_CPANEL_API_TOKEN_HERE':
        raise SystemExit("ERROR: Please paste your cPanel API Token into .env.cpanel first.")
    return cfg['CPANEL_HOST'].rstrip('/'), cfg['CPANEL_USER'], token


def cpanel_get(host, user, token, module, func, params=None):
    qs = urllib.parse.urlencode(params or {})
    url = f"{host}/execute/{module}/{func}" + (f"?{qs}" if qs else "")
    req = urllib.request.Request(url, headers={'Authorization': f'cpanel {user}:{token}'})
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.loads(resp.read().decode('utf-8'))


def cpanel_upload_file(host, user, token, remote_dir, local_path, remote_filename=None):
    filename = remote_filename or os.path.basename(local_path)
    boundary = f"----GnsDeployBoundary{uuid.uuid4().hex}"
    with open(local_path, 'rb') as f:
        file_bytes = f.read()

    parts = []
    for name, val in (('dir', remote_dir), ('overwrite', '1')):
        parts.append(
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="{name}"\r\n\r\n'
            f"{val}\r\n".encode('utf-8')
        )
    parts.append(
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file-1"; filename="{filename}"\r\n'
        f"Content-Type: application/octet-stream\r\n\r\n".encode('utf-8')
    )
    parts.append(file_bytes)
    parts.append(f"\r\n--{boundary}--\r\n".encode('utf-8'))
    body = b''.join(parts)

    url = f"{host}/execute/Fileman/upload_files"
    req = urllib.request.Request(
        url,
        data=body,
        method='POST',
        headers={
            'Authorization': f'cpanel {user}:{token}',
            'Content-Type': f'multipart/form-data; boundary={boundary}',
            'Content-Length': str(len(body)),
        },
    )
    with urllib.request.urlopen(req, timeout=300) as resp:
        return json.loads(resp.read().decode('utf-8'))


def cpanel_extract_zip(host, user, token, remote_dir, zip_filename):
    # cPanel API2 Fileman::fileop supports zip extraction
    qs = urllib.parse.urlencode({
        'cpanel_jsonapi_apiversion': '2',
        'cpanel_jsonapi_module': 'Fileman',
        'cpanel_jsonapi_func': 'fileop',
        'op': 'extract',
        'sourcefiles': f"{remote_dir}/{zip_filename}",
        'destfiles': remote_dir,
        'doubledecode': '1',
    })
    url = f"{host}/json-api/cpanel?{qs}"
    req = urllib.request.Request(url, headers={'Authorization': f'cpanel {user}:{token}'})
    with urllib.request.urlopen(req, timeout=180) as resp:
        return json.loads(resp.read().decode('utf-8'))


def cpanel_touch_restart(host, user, token, remote_dir):
    """Uploads a fresh tmp/restart.txt via UAPI Fileman/upload_files to restart Passenger / LiteSpeed apps."""
    import tempfile
    tmp_dir = f"{remote_dir}/tmp"
    # Ensure tmp directory exists via API2 Fileman::mkdir (safe if it already exists)
    try:
        qs = urllib.parse.urlencode({
            'cpanel_jsonapi_apiversion': '2',
            'cpanel_jsonapi_module': 'Fileman',
            'cpanel_jsonapi_func': 'mkdir',
            'path': remote_dir,
            'name': 'tmp',
        })
        req = urllib.request.Request(
            f"{host}/json-api/cpanel?{qs}",
            headers={'Authorization': f'cpanel {user}:{token}'},
        )
        urllib.request.urlopen(req, timeout=30).read()
    except Exception:
        pass

    fd, local_tmp = tempfile.mkstemp(prefix='restart_', suffix='.txt')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            f.write(f"restarted at {int(time.time())}\n")
        res = cpanel_upload_file(host, user, token, tmp_dir, local_tmp, remote_filename='restart.txt')
        if res.get('status'):
            return True
        print(f"  [WARN] Restart upload response: {res}")
        return False
    finally:
        if os.path.exists(local_tmp):
            os.remove(local_tmp)


def deploy_target(host, user, token, target):
    if target == 'backend':
        zip_path = os.path.join(ROOT, 'cpanel_backend_update.zip')
        remote_dir = f'/home/{user}/backend'
    elif target == 'frontend':
        zip_path = os.path.join(ROOT, 'cpanel_frontend_update.zip')
        remote_dir = f'/home/{user}/frontend'
    else:
        raise SystemExit(f"Unknown target: {target}")

    if not os.path.isfile(zip_path):
        raise SystemExit(f"ERROR: {zip_path} not found.")

    if target == 'backend':
        # Hard safety guard: never allow db.sqlite3, .env, or media/ inside backend zip
        import zipfile
        with zipfile.ZipFile(zip_path) as zf:
            for name in zf.namelist():
                low = name.replace('\\', '/').lower()
                if low == 'db.sqlite3' or low.endswith('/db.sqlite3') or low == '.env' or low.startswith('media/'):
                    raise SystemExit(f"SAFETY ABORT: Forbidden production file found in zip: {name}")

    size_mb = os.path.getsize(zip_path) / (1024 * 1024)
    print(f"[{target.upper()}] 1/3 Uploading {os.path.basename(zip_path)} ({size_mb:.2f} MB) -> {remote_dir} ...")
    up = cpanel_upload_file(host, user, token, remote_dir, zip_path)
    if not up.get('status'):
        raise SystemExit(f"Upload failed: {up}")
    print(f"[{target.upper()}]     Upload OK!")

    print(f"[{target.upper()}] 2/3 Extracting {os.path.basename(zip_path)} into {remote_dir} ...")
    ext = cpanel_extract_zip(host, user, token, remote_dir, os.path.basename(zip_path))
    err = ext.get('cpanelresult', {}).get('error')
    if err:
        raise SystemExit(f"Extract failed: {ext}")
    print(f"[{target.upper()}]     Extract OK!")

    print(f"[{target.upper()}] 3/3 Touching {remote_dir}/tmp/restart.txt to restart app ...")
    cpanel_touch_restart(host, user, token, remote_dir)
    print(f"[{target.upper()}]     Restart triggered!")

    if target == 'backend':
        print("[BACKEND] Running remote database migrations (/api/run-migration/) ...")
        time.sleep(2)
        try:
            req = urllib.request.Request(
                'https://api.gakkounoshiken.site/api/run-migration/',
                headers={'Accept': 'application/json', 'User-Agent': 'GakkouNoShiken-Deployer/1.0'},
            )
            with urllib.request.urlopen(req, timeout=90) as resp:
                txt = resp.read().decode('utf-8', errors='replace')
                print(f"[BACKEND] Migration status {resp.status}: {txt[:400]}")
        except Exception as exc:
            print(f"[BACKEND] Note: Please open https://api.gakkounoshiken.site/api/run-migration/ in browser ({exc})")


def main():
    arg = (sys.argv[1] if len(sys.argv) > 1 else 'all').strip().lower()
    host, user, token = load_env()

    if arg == 'all':
        deploy_target(host, user, token, 'backend')
        deploy_target(host, user, token, 'frontend')
    elif arg in ('backend', 'frontend'):
        deploy_target(host, user, token, arg)
    else:
        raise SystemExit("Usage: python deploy_cpanel.py [backend|frontend|all]")

    print("\nALL DONE! Deployment completed cleanly.")


if __name__ == '__main__':
    main()
