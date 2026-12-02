"""
Packages Next.js `output: 'standalone'` build into a clean, Linux-ready
`cpanel_frontend_update.zip` for cPanel Setup Node.js App (Node 20/22).
"""
import os
import zipfile

ROOT = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(ROOT)
STANDALONE_DIR = os.path.join(ROOT, '.next', 'standalone')
STATIC_DIR = os.path.join(ROOT, '.next', 'static')
PUBLIC_DIR = os.path.join(ROOT, 'public')
OUT_ZIP = os.path.join(PROJECT_ROOT, 'cpanel_frontend_update.zip')


def add_dir(zf: zipfile.ZipFile, src_dir: str, arc_prefix: str = '') -> int:
    count = 0
    for root, dirs, files in os.walk(src_dir):
        # Skip Windows-only native binaries or cache dirs if any exist
        dirs[:] = [
            d for d in dirs
            if not d.startswith('swc-win32') and d not in {'.cache', '__pycache__'}
        ]
        for f in files:
            if f.endswith('.exe') or f.endswith('.dll') or f == '.DS_Store':
                continue
            full = os.path.join(root, f)
            rel = os.path.relpath(full, src_dir).replace('\\', '/')
            arc = f"{arc_prefix}/{rel}" if arc_prefix else rel
            zf.write(full, arc)
            count += 1
    return count


def main():
    if not os.path.isdir(STANDALONE_DIR):
        raise SystemExit("ERROR: .next/standalone not found. Run `npx next build --webpack` first.")

    total = 0
    with zipfile.ZipFile(OUT_ZIP, 'w', zipfile.ZIP_DEFLATED) as zf:
        total += add_dir(zf, STANDALONE_DIR, '')
        if os.path.isdir(STATIC_DIR):
            total += add_dir(zf, STATIC_DIR, '.next/static')
        if os.path.isdir(PUBLIC_DIR):
            total += add_dir(zf, PUBLIC_DIR, 'public')

    size_mb = os.path.getsize(OUT_ZIP) / (1024 * 1024)
    print(f"Packaged {total} files into {OUT_ZIP} ({size_mb:.2f} MB)")


if __name__ == '__main__':
    main()
