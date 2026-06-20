"""Manim bar-model figures on PURE BLACK (for mix-blend-mode:screen compositing
inside Remotion — black -> transparent, bright art shows over the static grid).
Two clips: BarIntro (8 = x | y) and BarSplit (8 -> 5 | 3). Positioned so the bar
lands in Remotion's reserved figure band (screen center). Durations match the
andat / ketqua voice beats from timings2.json."""
import os, json
from manim import *

config.pixel_width = 1080
config.pixel_height = 1920
config.frame_rate = 30
config.frame_height = 16.0
config.frame_width = 9.0
config.background_color = "#000000"  # pure black -> screen-blend transparent

HERE = os.path.dirname(os.path.abspath(__file__))
TIM = json.load(open(os.path.join(HERE, "timings2.json"), encoding="utf-8"))
DUR = {b["id"]: b["dur"] + b["pad"] for b in TIM["beats"]}

A_COL = "#4ea8ff"; B_COL = "#ff9f43"; GOLD = "#ffc83d"
BAR_Y = -0.3
TOTAL_W = 7.0
H = 0.95


def bar_parts(fx):
    left = -TOTAL_W / 2; xw = TOTAL_W * fx
    xp = Rectangle(width=xw, height=H, color=A_COL, fill_color=A_COL, fill_opacity=0.55, stroke_width=3).move_to([left + xw / 2, BAR_Y, 0])
    yp = Rectangle(width=TOTAL_W - xw, height=H, color=B_COL, fill_color=B_COL, fill_opacity=0.55, stroke_width=3).move_to([left + xw + (TOTAL_W - xw) / 2, BAR_Y, 0])
    fr = Rectangle(width=TOTAL_W, height=H, color=WHITE, stroke_width=3).move_to([0, BAR_Y, 0])
    dv = Line([left + xw, BAR_Y - H / 2, 0], [left + xw, BAR_Y + H / 2, 0], color=WHITE, stroke_width=4)
    return xp, yp, fr, dv, left


class BarIntro(Scene):
    def construct(self):
        xp, yp, fr, dv, left = bar_parts(0.5)
        xl = Text("x", font="Segoe UI", weight=BOLD, font_size=40, color=WHITE).move_to(xp)
        yl = Text("y", font="Segoe UI", weight=BOLD, font_size=40, color=WHITE).move_to(yp)
        brace = Brace(fr, DOWN, color=WHITE)
        bt = Text("8 tỷ", font="Segoe UI", weight=BOLD, font_size=38, color=GOLD).next_to(brace, DOWN, buff=0.12)
        self.play(Create(fr), run_time=0.7)
        self.play(FadeIn(xp), FadeIn(yp), Create(dv), run_time=0.7)
        self.play(Write(xl), Write(yl), run_time=0.5)
        self.play(FadeIn(brace), Write(bt), run_time=0.6)
        self.wait(max(0.5, DUR.get("andat", 5) - 2.5))


class BarSplit(Scene):
    def construct(self):
        # start from a neutral half bar, morph to the real 5|3 split
        xp, yp, fr, dv, left = bar_parts(0.5)
        self.add(fr, xp, yp, dv)
        nxp, nyp, nfr, ndv, _ = bar_parts(5 / 8)
        n5 = Text("5", font="Segoe UI", weight=BOLD, font_size=46, color=WHITE).move_to(nxp)
        n3 = Text("3", font="Segoe UI", weight=BOLD, font_size=46, color=WHITE).move_to(nyp)
        lblA = Text("Ngân hàng A", font="Segoe UI", font_size=30, color=A_COL).next_to(nxp, UP, buff=0.3)
        lblB = Text("Ngân hàng B", font="Segoe UI", font_size=30, color=B_COL).next_to(nyp, UP, buff=0.3)
        self.play(Transform(xp, nxp), Transform(yp, nyp), Transform(dv, ndv), run_time=1.0)
        self.play(Write(n5), Write(n3), run_time=0.5)
        self.play(FadeIn(lblA, shift=DOWN * 0.2), FadeIn(lblB, shift=DOWN * 0.2), run_time=0.5)
        self.wait(max(0.5, DUR.get("ketqua", 5) - 2.0))
