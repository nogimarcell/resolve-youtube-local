"""Windows installer: run via Telepites.cmd as administrator."""
import ctypes
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import sys

PLUGIN_ID = 'com.local.resolve.youtube'

def sdk_candidates(program_data, program_files):
    return [
        Path(program_data) / 'Blackmagic Design/DaVinci Resolve/Support/Developer/Workflow Integrations/Examples/SamplePlugin/WorkflowIntegration.node',
        Path(program_files) / 'Blackmagic Design/DaVinci Resolve/Developer/Workflow Integrations/Examples/SamplePlugin/WorkflowIntegration.node',
        Path(program_data) / 'Blackmagic Design/DaVinci Resolve/Developer/Workflow Integrations/Examples/SamplePlugin/WorkflowIntegration.node',
    ]

def find_sdk(program_data, program_files, custom=None):
    candidates = ([Path(custom)] if custom else []) + sdk_candidates(program_data, program_files)
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    raise RuntimeError('Nem található a Resolve SDK WorkflowIntegration.node fájlja.\n'
                       'A keresett helyek:\n' + '\n'.join(map(str, candidates)) +
                       '\nEgyéni telepítésnél: Telepites.cmd "a Windowsos WorkflowIntegration.node teljes útvonala"')

def check_node(node):
    result = subprocess.check_output([node, '-p', 'JSON.stringify({major:Number(process.versions.node.split(".")[0]),arch:process.arch})'], text=True)
    info = json.loads(result)
    if info['major'] < 22 or info['arch'] != 'x64':
        raise RuntimeError('64 bites (x64) Node.js 22 vagy újabb szükséges: https://nodejs.org/')

def run(*args):
    subprocess.run([str(arg) for arg in args], check=True)

def main():
    if os.name != 'nt':
        raise RuntimeError('Ez a telepítő kizárólag Windowsra készült.')
    if platform.machine().lower() not in ('amd64', 'x86_64') or sys.maxsize <= 2**32:
        raise RuntimeError('Ez a kiadás x64 Windows és 64 bites Python használatára készült. ARM64 nincs támogatva.')
    if sys.version_info < (3, 10):
        raise RuntimeError('Python 3.10 vagy újabb szükséges; ajánlott: 3.12 vagy 3.13 (64-bit).')
    if not ctypes.windll.shell32.IsUserAnAdmin():
        raise RuntimeError('Zárd be ezt az ablakot. Jobb klikk a Telepites.cmd fájlon → Futtatás rendszergazdaként.')
    data = os.environ['PROGRAMDATA']
    files = os.environ.get('ProgramW6432', os.environ['PROGRAMFILES'])
    sdk = find_sdk(data, files, sys.argv[1] if len(sys.argv) > 1 else None)
    # Ensure a Windows PE DLL, not a mistakenly supplied macOS SDK module.
    with sdk.open('rb') as handle:
        if handle.read(2) != b'MZ':
            raise RuntimeError('A kiválasztott SDK-modul nem Windowsos bináris.')
    node = shutil.which('node.exe')
    if not node:
        candidate = Path(files) / 'nodejs/node.exe'
        node = str(candidate) if candidate.is_file() else None
    if not node:
        raise RuntimeError('Telepítsd a Node.js x64 változatát, majd indítsd újra a telepítőt: https://nodejs.org/')
    check_node(node)
    target = Path(data) / 'Blackmagic Design/DaVinci Resolve/Support/Workflow Integration Plugins' / PLUGIN_ID
    if target.exists():
        raise RuntimeError(f'Már létezik telepítés; nem írjuk felül:\n{target}\nFrissítés előtt nevezd át ezt a mappát zárt Resolve mellett.')
    source = Path(__file__).resolve().parent / 'plugin'
    target.parent.mkdir(parents=True, exist_ok=True)
    target.mkdir()  # Exclusive: never remove or overwrite an existing installation.
    try:
        for name in ('main.js', 'engine.js', 'preload.js', 'renderer.js', 'index.html', 'style.css', 'package.json', 'manifest.xml'):
            shutil.copy2(source / name, target / name)
        shutil.copy2(sdk, target / 'WorkflowIntegration.node')
        runtime = target / 'runtime'
        runtime.mkdir()
        print('Elkülönített letöltőeszközök telepítése. Internetkapcsolat szükséges.', flush=True)
        run(sys.executable, '-m', 'venv', runtime / 'venv')
        python = runtime / 'venv/Scripts/python.exe'
        run(python, '-m', 'pip', '--disable-pip-version-check', 'install', 'yt-dlp[default]', 'imageio-ffmpeg==0.6.0')
        binaries = runtime / 'bin'
        binaries.mkdir()
        ffmpeg_source = subprocess.check_output([str(python), '-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'], text=True).strip()
        ffmpeg = binaries / 'ffmpeg.exe'
        shutil.copy2(ffmpeg_source, ffmpeg)
        bundled_node = binaries / 'node.exe'
        shutil.copy2(node, bundled_node)
        config = {'python': str(python), 'ffmpeg': str(ffmpeg), 'node': str(bundled_node)}
        (target / 'tools.json').write_text(json.dumps(config, ensure_ascii=False, indent=2), encoding='utf-8')
        versions = subprocess.check_output([str(python), '-m', 'pip', 'freeze'], text=True)
        (runtime / 'installed-versions.txt').write_text(versions, encoding='utf-8')
        run(python, '-m', 'yt_dlp', '--version')
        run(ffmpeg, '-hide_banner', '-version')
        run(bundled_node, '--version')
    except BaseException:
        shutil.rmtree(target, ignore_errors=True)
        raise
    print('\nTelepítés kész. Indítsd újra a Resolve Studio alkalmazást.\n'
          'Workspace → Workflow Integrations → YouTube Local\n'
          f'Telepítési hely: {target}\n'
          'A kicsomagolt telepítőcsomag ezután törölhető. A Python-telepítést tartsd meg.')

if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print(f'\nHIBA: {error}', file=sys.stderr)
        sys.exit(1)
