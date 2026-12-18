import sys, glob, os
from PIL import Image
d = sys.argv[1]
fs = sorted(glob.glob(os.path.join(d, "still-*.png")), key=lambda f: float(f.split("still-")[1][:-4]))
W, H = 270, 480
cols = min(6, len(fs)); rows = (len(fs) + cols - 1) // cols
sheet = Image.new("RGB", (W * cols, H * rows), "black")
for i, f in enumerate(fs):
    sheet.paste(Image.open(f).convert("RGB").resize((W, H)), ((i % cols) * W, (i // cols) * H))
sheet.save(os.path.join(d, "sheet.png"))
