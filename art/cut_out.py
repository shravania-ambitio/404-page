# Cuts the pictures in art/source out of their flat blue background and writes the see-through pieces to lost-page/.
# Needs Python 3 with numpy and Pillow. Run from the project folder: python3 art/cut_out.py
# The crop numbers belong to these exact pictures. For a new picture, measure them again.
import numpy as np, os
from PIL import Image, ImageFilter
SRC, WEB = 'art/source/', 'lost-page/'

def key(name, bg, lo=.07, hi=.50):
    a = np.array(Image.open(SRC + name + '.png').convert('RGB')).astype(np.float32) / 255; r, g, b = a[..., 0], a[..., 1], a[..., 2]
    al = 1 - np.clip((b - np.maximum(r, g) - lo) / (hi - lo), 0, 1); al = np.where(al < .06, 0, al)
    c = (a - (1 - al)[..., None] * np.array(bg)) / np.maximum(al, .08)[..., None]; c = np.clip(c, 0, 1)
    c[..., 2] = np.minimum(c[..., 2], np.maximum(c[..., 0], c[..., 1]) + .03)      # no blue left on the edges
    return np.dstack([c, al])
def bleed(px):                                                                     # colour carries on under the clear part, so nothing shows a dark rim when it is scaled
    im = Image.fromarray((px * 255 + .5).astype(np.uint8)); a = np.array(im).astype(np.float32); m = a[..., 3:] / 255; col = a[..., :3] * m; w = m.copy()
    for r in (2, 6, 18, 60):
        b = np.array(Image.fromarray(np.clip(np.dstack([col, w * 255]), 0, 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(r))).astype(np.float32); f = (w[..., 0] < .02) & (b[..., 3] > 1)
        col[f] = b[..., :3][f] / b[..., 3:][f] * 255 * .999; w[f] = 1
    rgb = np.where(m > .5, a[..., :3], np.clip(col / np.maximum(w, .02), 0, 255)); return Image.fromarray(np.dstack([rgb, a[..., 3]]).astype(np.uint8))
bleed_rgb = lambda px: np.array(bleed(px))[..., :3] / 255.
def save(im, name, q=88): im.save(WEB + name + '.webp', quality=q, method=6, exact=True); print(name, im.size, os.path.getsize(WEB + name + '.webp') // 1024, 'KB')

warm = lambda px: px[..., 2].__setitem__(px[..., 0] > px[..., 1] + .08, np.minimum(px[..., 2], px[..., 1] + .04)[px[..., 0] > px[..., 1] + .08])      # no violet on the edges of anything red
px = key('lighthouse', (0, 0, 1)); warm(px); r = px[298:348]; thin = (r[..., 3] > .02) & (r[..., 3] < .93); r[thin, :3] = (.40, .34, .33); r[thin, 3] = np.minimum(1, r[thin, 3] * 2.4)      # the thin railing keeps its own dark colour
save(bleed(px[80:1272, 278:478]), 'lighthouse', 90)
# the clouds: the long bank, and two small ones that drift
px = key('clouds', (0, 0, 1), .0, .75); solid = px.copy(); solid[..., 3] = np.array(Image.fromarray(((px[..., 3] > .97) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5))) / 255; px[..., :3] = np.array(bleed(solid))[..., :3] / 255.      # the airy edges take the colour of the cloud beside them
px = np.array(Image.fromarray((np.clip(px, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(.7))).astype(np.float32) / 255
q = px[236:520, 40:1310].copy(); yy, xx = np.mgrid[236:520, 40:1310]; q[(xx < 390) & (yy < 418) & (yy < 455 - (xx - 40) * .12)] = 0; q[(xx > 1050) & (yy < 374) & (xx - 1050 > (374 - yy) * -.2) & ~((xx < 1078) & (yy > 342))] = 0; save(bleed(q), 'cloud-bank', 84)
save(bleed(px[332:420, 40:384]), 'cloud-small-a', 84); px[345:376, 1056:1080] = 0; save(bleed(px[282:376, 1056:1236]), 'cloud-small-b', 84)
# the boat broken in half, painted with the same brush as the rocks, each half on its own; its red pulled to the red of the lighthouse bands
px = key('boat-halves', (0, 0, 1), .10, .50); warm(px); c = px[..., :3]; r, g = c[..., 0], c[..., 1]; red = np.clip((r - g - .28) / .16, 0, 1)[..., None]; c[:] = np.clip(c * (1 - red) + red * (c * np.array((.93, .90, .90)) + np.array((.0, .035, .035))), 0, 1)
lum = c.mean(-1, keepdims=True); wood = (1 - red) * np.clip((c[..., :1] - c[..., 2:] - .06) / .10, 0, 1); tint = np.where(lum > .58, 1, 0) * np.array((.05, .035, .025)); c[:] = np.clip(c + wood * ((lum - c) * .24 + (lum - .56) * .22 + tint * np.clip((lum - .58) / .12, 0, 1)), 0, 1)      # the wood takes the peach light and mauve shade of the rocks
save(bleed(px[256:560, 90:612]), 'boat-back', 92); save(bleed(px[244:560, 696:1256]), 'boat-front', 92)
# the headland, with the leftover haze above it taken away, and a map of the grass and flowers that move
px = key('headland', (0, 0, 1)); H, W = px.shape[:2]; k = W / 2000; yy, xx = np.mgrid[0:H, 0:W] / k; px[(yy < 366) | ((xx > 1500) & (yy < 366 + (xx - 1500) * .22) & (xx < 1640))] = 0
y0 = int(360 * k); px = px[y0:]; save(bleed(px), 'headland', 86); far = px.copy(); cut = np.interp(xx[0], [0, 1122, 1124, 1190, 1290, 1480, 2000], [806, 806, 773, 765, 751, 738, 700]) + np.sin(xx[0] / 23.) * 2.5 + np.sin(xx[0] / 9.) * 1.5; far[..., 3] *= np.clip((cut - yy[y0:]) / 2 + .5, 0, 1); save(bleed(far), 'headland-phone', 86)      # for phones: the headland without the ground in front, so there is open water
yy = yy[y0:]; r, g, b = px[..., 0], px[..., 1], px[..., 2]
grass = ((g > b + .10) & (g > r * .90)) | ((r > g + .16) & (b > g + .02)); grass = grass * px[..., 3] * np.clip((yy - 560) / 420, 0, 1)
m = Image.fromarray((np.clip(grass, 0, 1) * 255).astype(np.uint8)).resize((688, round(688 * px.shape[0] / W)), Image.BOX).filter(ImageFilter.GaussianBlur(5)); m.save(WEB + 'headland-wind-map.png', optimize=True)
