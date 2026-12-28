"""WOLHWA offline storyboard to silent H.264 MP4 (no network or API)."""
import argparse, json, os, shutil, subprocess, tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

def wrap(draw, text, font, width):
    lines = []
    for para in text.splitlines() or [""]:
        line = ""
        for char in para:
            if line and draw.textlength(line + char, font=font) > width:
                lines.append(line.strip()); line = char
            else: line += char
        lines.append(line.strip())
    return lines

def validate(data):
    if data.get("format") not in ("short", "long"): raise ValueError("format must be short or long")
    scenes = data.get("scenes")
    if not isinstance(scenes,list) or not 1 <= len(scenes) <= 20: raise ValueError("1–20 scenes required")
    for s in scenes:
        if not isinstance(s.get("text"),str) or not s["text"].strip() or len(s["text"])>160: raise ValueError("scene text must be 1–160 characters")
        if type(s.get("seconds")) is not int or not 1<=s["seconds"]<=120: raise ValueError("scene seconds must be integer 1–120")
    if sum(s["seconds"] for s in scenes)>600: raise ValueError("maximum 10 minutes")
    return scenes

def frame(data, scene, index, total, fontfile, font_index):
    w,h=(1080,1920) if data["format"]=="short" else (1920,1080)
    im=Image.new("RGB",(w,h),"#10221a"); d=ImageDraw.Draw(im)
    m=round(w*.1); v=round(h*.13); r=round(min(w,h)*.34); cx=round(w*.85);cy=round(h*.18)
    d.ellipse((cx-r,cy-r,cx+r,cy+r),fill="#1d372a")
    d.rounded_rectangle((m-22,v-22,w-m+22,h-v+22),radius=16,outline="#567662",width=3)
    def font(size): return ImageFont.truetype(fontfile,size,index=font_index)
    small=font(max(22,round(w*.026))); d.text((m,v+30),str(data.get("brand","WOLHWA"))[:40]+" / "+str(scene.get("label","SCENE"))[:24],font=small,fill="#a6f3bf",anchor="lm")
    size=round(min(w,h)*.087)
    while True:
        f=font(size); lines=wrap(d,scene["text"],f,w-2*m)
        if len(lines)*size*1.35<=h*.53 or size<=28: break
        size-=3
    y=h*.49-(len(lines)-1)*size*.675
    for line in lines:
        d.text((m,round(y)),line,font=f,fill="#f0f4ed",anchor="lm");y+=size*1.35
    d.rectangle((m,h-v-22,m+round((w-2*m)*(index+1)/total),h-v-16),fill="#a6f3bf")
    d.text((m,h-v+18),f"{index+1:02} / {total:02}",font=small,fill="#a6f3bf",anchor="lm")
    return im

def render(board, out, fontfile, font_index):
    data=json.loads(Path(board).read_text(encoding="utf-8")); scenes=validate(data)
    if not shutil.which("ffmpeg"):raise RuntimeError("Install FFmpeg first.")
    out=Path(out).resolve()
    if out.suffix.lower()!=".mp4":raise ValueError("output must end in .mp4")
    if out.exists():raise FileExistsError("Output already exists; choose another name.")
    out.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="wolhwa-video-") as temp:
        folder=Path(temp); parts=[]
        for i,s in enumerate(scenes):
            img=folder/f"frame{i:02}.png"; part=folder/f"part{i:02}.mp4"
            frame(data,s,i,len(scenes),fontfile,font_index).save(img)
            subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-loop","1","-framerate","30","-i",str(img),"-t",str(s["seconds"]),"-vf","format=yuv420p","-c:v","libx264","-preset","fast","-crf","21","-threads","2","-an",str(part)],check=True)
            parts.append(f"file '{part.as_posix()}'")
        manifest=folder/"parts.txt";manifest.write_text("\n".join(parts)+"\n",encoding="utf-8")
        subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-f","concat","-safe","0","-i",str(manifest),"-c","copy","-movflags","+faststart","-n",str(out)],check=True)
    return out

if __name__=="__main__":
    a=argparse.ArgumentParser(description=__doc__);a.add_argument("storyboard");a.add_argument("output");a.add_argument("--font",default=os.environ.get("WOLHWA_FONT","/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"));a.add_argument("--font-index",type=int,default=1);args=a.parse_args()
    print(render(args.storyboard,args.output,args.font,args.font_index))
