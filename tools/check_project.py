"""Read-only checks for TRPG Replay Toolkit exports. Python 3.10+, standard library."""
import argparse
import json
import math
from pathlib import Path
import re
import subprocess
import wave


def require(value, message):
    if not value:
        raise ValueError(message)


def seconds(value):
    h, m, s = value.replace(",", ".").split(":")
    return int(h) * 3600 + int(m) * 60 + float(s)


def inspect(project, video=None, ffprobe="ffprobe"):
    folder = project.resolve().parent
    doc = json.loads(project.read_text(encoding="utf-8-sig"))
    fps = doc["config"]["frame_rate"]
    require(fps in (24, 30), "仅支持 24 或 30 fps")
    require(len(doc["logfile"]) == 1, "仅支持单个剧本")
    for media in doc["mediadef"].values():
        path = media.get("filepath")
        if path:
            file = (folder / path[2:]).resolve()
            require(path.startswith("@/art/") and file.is_relative_to(folder) and file.is_file(),
                    f"缺失或非本工程图片 {path}")
    subs = re.split(r"\n\s*\n", project.with_suffix(".srt").read_text(encoding="utf-8-sig").strip())
    clock = 0
    count = 0
    recorded = 0
    pause = None
    for row in next(iter(doc["logfile"].values())).values():
        kind = row["type"]
        if kind == "set":
            require(row["target"] == "asterisk_pause" and row["value"] == 10, "未知停顿设置")
            pause = row["value"]
        elif kind == "background":
            clock += row["bg_method"]["method_dur"]
        elif kind == "dialog":
            count += 1
            require(pause is not None and count <= len(subs), "缺少停顿设置或字幕条目")
            role = row["charactor_set"]["0"]["name"]
            actor = doc["chartab"][role + ".default"]
            require(actor["Bubble"] in doc["mediadef"], f"气泡未定义 {role}")
            require(actor["Animation"] == "NA" or actor["Animation"] in doc["mediadef"],
                    f"立绘未定义 {role}")
            sound = row["sound_set"]["*"]
            lock = float(sound["time"])
            require(0 < lock <= 120, f"第 {count} 句时长异常")
            if sound["sound"] != "NA":
                recorded += 1
                key = f"audio/{count:03}.wav"
                require(sound["sound"] == f"'@/{key}'", f"第 {count} 句文件编号不符")
                path = (folder / key).resolve()
                require(path.is_relative_to(folder) and path.is_file(), f"缺失 {key}")
                with wave.open(str(path)) as audio:
                    require(audio.getsampwidth() == 2 and audio.getnchannels() in (1, 2),
                            f"{key} 需要 16 位 PCM 单声道或双声道")
                    require(0 < audio.getnframes() / audio.getframerate() <= lock + 1e-6,
                            f"{key} 时长不在播放区间内")
            no, interval, text = subs[count - 1].split("\n", 2)
            a, b = map(seconds, interval.split(" --> "))
            start = (clock + pause // 2) / fps
            require(int(no) == count and text == role + "｜" + row["content"],
                    f"第 {count} 句字幕或角色不符")
            require(abs(a - start) < .001 and abs(b - (start + lock)) < .001,
                    f"第 {count} 句字幕时间不符")
            clock += pause + math.ceil(lock * fps)
        else:
            raise ValueError("不支持此类指令 " + kind)
    require(count == len(subs) and count > 0, "字幕和台本行数不符")
    if video:
        info = json.loads(subprocess.check_output(
            [ffprobe, "-v", "error", "-show_streams", "-of", "json", str(video.resolve())]))
        v = next(x for x in info["streams"] if x["codec_type"] == "video")
        require(int(v["nb_frames"]) == clock and v["avg_frame_rate"] == f"{fps}/1",
                "视频帧数或帧率不符")
        if recorded:
            a = next(x for x in info["streams"] if x["codec_type"] == "audio")
            require(abs(float(a["duration"]) - clock / fps) < 1 / fps, "音画长度差异过大")
    print(f"通过 | {count} 句 | {recorded} 条配音 | {clock} 帧 | {clock/fps:.3f} 秒")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path)
    parser.add_argument("--video", type=Path)
    parser.add_argument("--ffprobe", default="ffprobe")
    args = parser.parse_args()
    try:
        inspect(args.project, args.video, args.ffprobe)
    except StopIteration:
        parser.exit(1, "未找到所需音视频轨道\n")
    except (OSError, ValueError, IndexError, KeyError, TypeError, EOFError, wave.Error,
            subprocess.CalledProcessError) as err:
        parser.exit(1, f"检查失败：{err}\n")
