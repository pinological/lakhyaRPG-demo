# Cuts the two finishing-move icons out of their black. python -I finishers.py finishers.jpg <public/ui/finishers.webp>
import sys, numpy as np, cv2
a = cv2.imread(sys.argv[1]); H, W = a.shape[:2]; out = []
for x0 in (0, W // 2):
    h = a[:, x0:x0 + W // 2]; m = (h.max(2) > 45).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    c = max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0], key=cv2.contourArea); x, y, w, hh = cv2.boundingRect(c); print('icon', x, y, w, hh)
    mask = np.zeros(m.shape, np.uint8); cv2.drawContours(mask, [cv2.convexHull(c)], -1, 255, -1); mask = cv2.GaussianBlur(cv2.erode(mask, np.ones((5, 5), np.uint8)), (0, 0), 1.2)
    s = max(w, hh); cx, cy = x + w // 2, y + hh // 2; rgba = np.dstack([h, mask]); pad = s; rgba = cv2.copyMakeBorder(rgba, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=0)
    out.append(cv2.resize(rgba[cy - s // 2 + pad:cy + s // 2 + pad, cx - s // 2 + pad:cx + s // 2 + pad], (384, 384), interpolation=cv2.INTER_AREA))
cv2.imwrite(sys.argv[2], np.hstack(out), [cv2.IMWRITE_WEBP_QUALITY, 90])
