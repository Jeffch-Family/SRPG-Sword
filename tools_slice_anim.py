#!/usr/bin/env python3
"""Slice 8-frame magenta sprite sheets -> normalized frames -> src/assets/anim.ts (base64 webp).
Usage: python3 tools_slice_anim.py id=path [id=path ...]  (merges with existing anim.ts entries via public/assets/anim frames)"""
import sys, os, io, base64, json
from PIL import Image
import numpy as np
from scipy import ndimage

ROOT = os.path.dirname(os.path.abspath(__file__))
FRAMES = ['idle','run1','run2','windup','strike','recovery','hurt','dodge']
OUTDIR = os.path.join(ROOT,'public/assets/anim'); os.makedirs(OUTDIR, exist_ok=True)

def slice_sheet(path):
    im = Image.open(path).convert('RGB')
    a = np.asarray(im).astype(int)
    # magenta mask: high R,B low G
    magenta = (a[:,:,0]>150)&(a[:,:,2]>150)&(a[:,:,1]<140)
    fg = ~magenta
    lab,n = ndimage.label(fg)
    objs = ndimage.find_objects(lab)
    comps=[]
    for i,sl in enumerate(objs,1):
        area = int((lab[sl]==i).sum())
        if area<800: continue
        y0,y1=sl[0].start,sl[0].stop; x0,x1=sl[1].start,sl[1].stop
        comps.append(dict(i=i,area=area,x0=x0,x1=x1,y0=y0,y1=y1,cx=(x0+x1)/2,cy=(y0+y1)/2))
    comps.sort(key=lambda c:-c['area'])
    comps=comps[:8]
    # split merged frames (weapon touching neighbour) at vertical-projection valley
    while len(comps)<8:
        c=max(comps,key=lambda c:c['x1']-c['x0'])
        sub=fg[c['y0']:c['y1'],c['x0']:c['x1']]
        col=sub.sum(axis=0); w=len(col)
        lo,hi=int(w*0.3),int(w*0.7)
        cutx=lo+int(np.argmin(col[lo:hi]))
        comps.remove(c)
        for x0,x1 in [(c['x0'],c['x0']+cutx),(c['x0']+cutx,c['x1'])]:
            ys,xs=np.where(fg[c['y0']:c['y1'],x0:x1])
            comps.append(dict(i=0,area=int(len(xs)),x0=x0,x1=x1,y0=c['y0']+int(ys.min()),y1=c['y0']+int(ys.max())+1,cx=(x0+x1)/2,cy=c['cy']))
    # split rows by cy median gap: sort cy, largest gap
    by_y=sorted(comps,key=lambda c:c['cy'])
    gaps=[by_y[i+1]['cy']-by_y[i]['cy'] for i in range(7)]
    cut=gaps.index(max(gaps))+1
    top=sorted(by_y[:cut],key=lambda c:c['cx']); bot=sorted(by_y[cut:],key=lambda c:c['cx'])
    ordered=top+bot
    print(path, 'rows',len(top),len(bot), [(c['x1']-c['x0'],c['y1']-c['y0']) for c in ordered])
    frames=[]
    rgba=np.dstack([a, np.where(magenta,0,255).astype(int)]).astype(np.uint8)
    # despill magenta fringe
    spill=(rgba[:,:,0]>120)&(rgba[:,:,2]>120)&(rgba[:,:,1]<170)&(rgba[:,:,3]>0)
    rgba[spill,0]=np.minimum(rgba[spill,0],rgba[spill,1]+40)
    rgba[spill,2]=np.minimum(rgba[spill,2],rgba[spill,1]+40)
    full=Image.fromarray(rgba,'RGBA')
    for c in ordered:
        pad=6
        crop=full.crop((max(0,c['x0']-pad),max(0,c['y0']-pad),c['x1']+pad,c['y1']+pad))
        # keep only the largest connected component: drops neighbour fragments inside bbox
        ca=np.asarray(crop)[:,:,3]>0
        lab2,n2=ndimage.label(ca)
        if n2>1:
            areas=ndimage.sum(ca,lab2,range(1,n2+1))
            keep=int(np.argmax(areas))+1
            arr=np.asarray(crop).copy(); arr[lab2!=keep,3]=0
            crop=Image.fromarray(arr,'RGBA')
        bbox=crop.getchannel('A').getbbox()
        if bbox: crop=crop.crop(bbox)
        frames.append(crop)
    # normalize: median height 280 on 512x320 canvas (6-head frames + mounted width, no crop)
    hs=sorted(f.height for f in frames); med=hs[len(hs)//2]
    scale=280/med
    out=[]
    for f in frames:
        nf=f.resize((max(1,int(f.width*scale)),max(1,int(f.height*scale))),Image.LANCZOS)
        canvas=Image.new('RGBA',(512,320),(0,0,0,0))
        canvas.alpha_composite(nf,((512-nf.width)//2,320-nf.height))
        out.append(canvas)
    return out

def main():
    for arg in sys.argv[1:]:
        cid,path=arg.split('=',1)
        frames=slice_sheet(path)
        d=os.path.join(OUTDIR,cid); os.makedirs(d,exist_ok=True)
        for name,f in zip(FRAMES,frames):
            f.save(os.path.join(d,name+'.png'))
        print(cid,'ok')
    # rebuild anim.ts from all frame dirs
    data={}
    for cid in sorted(os.listdir(OUTDIR)):
        d=os.path.join(OUTDIR,cid)
        if not os.path.isdir(d): continue
        data[cid]={}
        for name in FRAMES:
            p=os.path.join(d,name+'.png')
            if not os.path.exists(p): continue
            im=Image.open(p)
            buf=io.BytesIO(); im.save(buf,'WEBP',quality=82,method=6)
            data[cid][name]='data:image/webp;base64,'+base64.b64encode(buf.getvalue()).decode()
    ts="// 戰鬥多幀 sprite（AI 生成 sprite sheet 切幀，base64 內嵌；原圖 public/assets/anim/{id}/{frame}.png）\n"
    ts+="export type AnimFrame='idle'|'run1'|'run2'|'windup'|'strike'|'recovery'|'hurt'|'dodge';\n"
    ts+="export const ANIM: Record<string,Partial<Record<AnimFrame,string>>> = "+json.dumps(data)+";\n"
    open(os.path.join(ROOT,'src/assets/anim.ts'),'w').write(ts)
    print('anim.ts',len(ts),'chars',list(data.keys()))

if __name__=='__main__': main()
