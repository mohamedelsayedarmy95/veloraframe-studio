import subprocess
import os

stills_dir = r"D:\AntiGravity\Studio\studio-engine\out\savefix_stills"
os.makedirs(stills_dir, exist_ok=True)

test_frames = [25, 75, 180, 340, 500, 680, 840]

for f in test_frames:
    out_file = os.path.join(stills_dir, f"frame_{f:03d}.png")
    cmd = f'npx remotion still src/index.ts SaveFixPromo-9x16 "{out_file}" --frame={f}'
    print(f"Rendering frame {f}...")
    subprocess.run(cmd, cwd=r"D:\AntiGravity\Studio\studio-engine", shell=True, check=True)

print("All stills rendered successfully:", os.listdir(stills_dir))
