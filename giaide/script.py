"""Giải đề TikTok — bài toán lãi suất 2 ngân hàng. Manim CE, 1080x1920.
Nền đen + lưới trắng; giải từng bước bằng MathTex (LaTeX); pace khớp voice (timings.json).
Kỷ luật bố cục: mỗi bước fade sạch, có vùng cố định -> dễ nhìn, không chồng chữ."""
import os, json
from manim import *

config.pixel_width = 1080
config.pixel_height = 1920
config.frame_rate = 30
config.frame_height = 16.0
config.frame_width = 9.0
config.background_color = "#05060a"

HERE = os.path.dirname(os.path.abspath(__file__))
TIM = json.load(open(os.path.join(HERE, "timings.json"), encoding="utf-8"))
BEATS = TIM["beats"]
TOTAL = TIM["total"]
def beat_end(i):
    return BEATS[i + 1]["start"] if i + 1 < len(BEATS) else TOTAL

A_COL = "#4ea8ff"
B_COL = "#ff9f43"
GOLD = "#ffc83d"
GREEN = "#4ade80"
FONT = "Segoe UI"

Y_HEAD = 5.7
BAR_Y = 2.6

def vtext(s, **kw):
    kw.setdefault("font", FONT)
    return Text(s, **kw)


class SolveDe(Scene):
    def construct(self):
        self.clock = 0.0
        self.grid()
        self.title = vtext("BÀI TOÁN LÃI SUẤT", weight=BOLD, font_size=56, color=GOLD).to_edge(UP, buff=0.7)
        self._head_on = False  # section label appears from beat 2
        self.beat_hook(0)
        self.beat_andat(1)
        self.beat_ptlai(2)
        self.beat_the(3)
        self.beat_giai(4)
        self.beat_ketqua(5)
        self.beat_thulai(6)

    # pacing
    def p(self, *a, rt=0.7, **k):
        self.play(*a, run_time=rt, **k); self.clock += rt

    def w(self, t):
        if t > 0.001:
            self.wait(t); self.clock += t

    def to(self, target):
        self.w(target - self.clock)

    def grid(self):
        plane = NumberPlane(
            x_range=[-6, 6, 1], y_range=[-10, 10, 1],
            background_line_style={"stroke_color": WHITE, "stroke_opacity": 0.15, "stroke_width": 1.2},
            axis_config={"stroke_color": WHITE, "stroke_opacity": 0.2, "stroke_width": 1.2},
        )
        self.add(plane)

    def set_head(self, s):
        new = vtext(s, weight=BOLD, font_size=40, color=GOLD).next_to(self.title, DOWN, buff=0.45)
        if self._head_on:
            self.p(Transform(self.head, new), rt=0.4)
        else:
            self.head = new; self._head_on = True
            self.p(FadeIn(self.head, shift=DOWN * 0.2), rt=0.4)

    # ---- beat 1: hook ----
    def beat_hook(self, i):
        self.p(FadeIn(self.title, shift=DOWN * 0.3), rt=0.6)
        coin = VGroup(
            Circle(radius=0.85, color=GOLD, fill_opacity=0.18, stroke_width=3),
            vtext("8 TỶ", weight=BOLD, font_size=38, color=GOLD),
        ).move_to([0, 4.0, 0])
        self.p(GrowFromCenter(coin[0]), Write(coin[1]), rt=0.7)
        bankA = self.bank_box("NGÂN HÀNG A", "6%/năm", A_COL).move_to([-2.1, 1.4, 0])
        bankB = self.bank_box("NGÂN HÀNG B", "5%/năm", B_COL).move_to([2.1, 1.4, 0])
        arrA = Arrow(coin.get_bottom(), bankA.get_top(), buff=0.15, color=A_COL, stroke_width=5)
        arrB = Arrow(coin.get_bottom(), bankB.get_top(), buff=0.15, color=B_COL, stroke_width=5)
        self.p(GrowArrow(arrA), GrowArrow(arrB), rt=0.6)
        self.p(FadeIn(bankA, shift=UP * 0.2), FadeIn(bankB, shift=UP * 0.2), rt=0.7)
        lai = vtext("Tổng lãi sau 1 năm = 450 triệu", font_size=34, color=GREEN).move_to([0, -0.9, 0])
        ask = vtext("Gửi mỗi ngân hàng bao nhiêu?", weight=BOLD, font_size=40, color=GOLD).move_to([0, -2.4, 0])
        box = SurroundingRectangle(ask, color=GOLD, buff=0.25, corner_radius=0.12)
        self.p(FadeIn(lai), rt=0.6)
        self.p(Write(ask), Create(box), rt=0.8)
        self.hook_grp = VGroup(coin, bankA, bankB, arrA, arrB, lai, ask, box)
        self.to(beat_end(i))

    def bank_box(self, name, rate, col):
        body = RoundedRectangle(width=3.0, height=1.4, corner_radius=0.14, color=col, fill_opacity=0.12, stroke_width=3)
        nm = vtext(name, weight=BOLD, font_size=24, color=col)
        rt = vtext(rate, font_size=28, color=WHITE)
        VGroup(nm, rt).arrange(DOWN, buff=0.12).move_to(body)
        return VGroup(body, nm, rt)

    # ---- beat 2: đặt ẩn + bar + (1) ----
    def beat_andat(self, i):
        self.p(FadeOut(self.hook_grp), rt=0.5)
        self.set_head("① Đặt ẩn")
        dx = vtext("x = tiền gửi ngân hàng A  (tỷ)", font_size=30, color=A_COL).move_to([0, 4.4, 0])
        dy = vtext("y = tiền gửi ngân hàng B  (tỷ)", font_size=30, color=B_COL).next_to(dx, DOWN, buff=0.25)
        self.p(Write(dx), rt=0.6); self.p(Write(dy), rt=0.6)
        bar = self.make_bar(0.55)
        self.bar = bar
        self.p(Create(bar["frame"]), rt=0.5)
        self.p(FadeIn(bar["xpart"]), FadeIn(bar["ypart"]), Create(bar["divider"]), rt=0.6)
        self.p(Write(bar["xlab"]), Write(bar["ylab"]), FadeIn(bar["brace"]), Write(bar["btext"]), rt=0.6)
        eq1 = MathTex("x", "+", "y", "=", "8", font_size=66).move_to([0, -1.2, 0])
        eq1[0].set_color(A_COL); eq1[2].set_color(B_COL)
        tag1 = vtext("(1)", font_size=30).next_to(eq1, RIGHT, buff=0.4)
        self.p(Write(eq1), FadeIn(tag1), rt=0.8)
        self.eq1 = VGroup(eq1, tag1)
        self.defs = VGroup(dx, dy)
        self.to(beat_end(i))

    def make_bar(self, fx, total_w=7.0):
        h = 0.8; left = -total_w / 2; xw = total_w * fx
        xpart = Rectangle(width=xw, height=h, color=A_COL, fill_color=A_COL, fill_opacity=0.5, stroke_width=2).move_to([left + xw / 2, BAR_Y, 0])
        ypart = Rectangle(width=total_w - xw, height=h, color=B_COL, fill_color=B_COL, fill_opacity=0.5, stroke_width=2).move_to([left + xw + (total_w - xw) / 2, BAR_Y, 0])
        frame = Rectangle(width=total_w, height=h, color=WHITE, stroke_width=2.5).move_to([0, BAR_Y, 0])
        divider = Line([left + xw, BAR_Y - h / 2, 0], [left + xw, BAR_Y + h / 2, 0], color=WHITE, stroke_width=3)
        xlab = vtext("x", font_size=32, color=WHITE).move_to(xpart)
        ylab = vtext("y", font_size=32, color=WHITE).move_to(ypart)
        brace = Brace(frame, DOWN, color=WHITE)
        btext = vtext("8 tỷ", font_size=32, color=GOLD).next_to(brace, DOWN, buff=0.1)
        return dict(frame=frame, xpart=xpart, ypart=ypart, divider=divider, xlab=xlab, ylab=ylab,
                    brace=brace, btext=btext, total_w=total_w, h=h)

    def bar_group(self):
        b = self.bar
        return VGroup(b["frame"], b["xpart"], b["ypart"], b["divider"], b["xlab"], b["ylab"], b["brace"], b["btext"])

    # ---- beat 3: phương trình lãi (2) ----
    def beat_ptlai(self, i):
        self.set_head("② Lập phương trình lãi")
        self.p(FadeOut(self.defs), self.eq1.animate.scale(0.62).to_corner(UL, buff=0.4).shift(DOWN * 1.5), rt=0.6)
        conv = vtext("450 triệu = 0,45 tỷ", font_size=32, color=GREEN).move_to([0, 4.4, 0])
        self.p(Write(conv), rt=0.6)
        laiA = MathTex(r"6\%\cdot x = 0{,}06\,x", font_size=42, color=A_COL).move_to([0, 0.6, 0])
        laiB = MathTex(r"5\%\cdot y = 0{,}05\,y", font_size=42, color=B_COL).next_to(laiA, DOWN, buff=0.35)
        self.p(Write(laiA), rt=0.7); self.p(Write(laiB), rt=0.7)
        eq2 = MathTex("0{,}06", "x", "+", "0{,}05", "y", "=", "0{,}45", font_size=58).move_to([0, -1.8, 0])
        eq2[1].set_color(A_COL); eq2[4].set_color(B_COL)
        tag2 = vtext("(2)", font_size=30).next_to(eq2, RIGHT, buff=0.35)
        box2 = SurroundingRectangle(eq2, color=GOLD, buff=0.2, corner_radius=0.1)
        self.p(TransformFromCopy(VGroup(laiA, laiB), eq2), FadeIn(tag2), rt=1.0)
        self.p(Create(box2), rt=0.5)
        self.eq2 = VGroup(eq2, tag2, box2)
        self.conv = conv; self.laigrp = VGroup(laiA, laiB)
        self.to(beat_end(i))

    # ---- beat 4: rút thế ----
    def beat_the(self, i):
        self.set_head("③ Rút thế")
        self.p(FadeOut(self.conv), FadeOut(self.laigrp), FadeOut(self.bar_group()),
               self.eq2.animate.scale(0.62).to_corner(UR, buff=0.4).shift(DOWN * 1.5), rt=0.6)
        frm1 = vtext("Từ (1):", font_size=32, color=WHITE).move_to([0, 1.6, 0])
        sub_y = MathTex("y", "=", "8", "-", "x", font_size=70).next_to(frm1, DOWN, buff=0.35)
        sub_y[0].set_color(B_COL); sub_y[4].set_color(A_COL)
        self.p(Write(frm1), rt=0.4); self.p(Write(sub_y), rt=0.8)
        arr = vtext("thế vào (2) ↓", font_size=32, color=GOLD).next_to(sub_y, DOWN, buff=0.5)
        self.p(FadeIn(arr, shift=DOWN * 0.25), rt=0.6)
        self.suby = VGroup(frm1, sub_y); self.arr_the = arr
        self.to(beat_end(i))

    # ---- beat 5: giải ----
    def beat_giai(self, i):
        self.set_head("④ Giải tìm x")
        self.p(FadeOut(self.arr_the), self.suby.animate.scale(0.8).to_edge(UP, buff=2.0), rt=0.5)
        lines = [
            r"0{,}06\,x + 0{,}05\,(8 - x) = 0{,}45",
            r"0{,}06\,x + 0{,}4 - 0{,}05\,x = 0{,}45",
            r"0{,}01\,x + 0{,}4 = 0{,}45",
            r"0{,}01\,x = 0{,}05",
            r"x = 5",
        ]
        mobs = VGroup(*[MathTex(s, font_size=48) for s in lines]).arrange(DOWN, buff=0.45).move_to([0, -1.2, 0])
        for m in mobs:
            if m.width > 8.2:
                m.scale_to_fit_width(8.2)
        self.p(Write(mobs[0]), rt=0.8)
        for k in range(1, len(lines)):
            self.p(FadeIn(mobs[k], shift=DOWN * 0.2), rt=0.7)
        mobs[-1].set_color(GOLD)
        box = SurroundingRectangle(mobs[-1], color=GOLD, buff=0.18, corner_radius=0.1)
        self.p(Create(box), mobs[-1].animate.scale(1.18), rt=0.7)
        self.giai = VGroup(mobs, box)
        self.to(beat_end(i))

    # ---- beat 6: kết quả ----
    def beat_ketqua(self, i):
        self.set_head("⑤ Kết quả")
        self.p(FadeOut(self.giai), FadeOut(self.suby), FadeOut(self.eq1), FadeOut(self.eq2), rt=0.6)
        bar = self.make_bar(5 / 8)
        self.bar = bar
        self.p(Create(bar["frame"]), FadeIn(bar["xpart"]), FadeIn(bar["ypart"]), Create(bar["divider"]),
               FadeIn(bar["brace"]), Write(bar["btext"]), rt=0.7)
        x5 = vtext("5", weight=BOLD, font_size=38, color=WHITE).move_to(bar["xpart"])
        y3 = vtext("3", weight=BOLD, font_size=38, color=WHITE).move_to(bar["ypart"])
        self.p(Write(x5), Write(y3), rt=0.5)
        ansA = VGroup(MathTex("x = 5", font_size=50, color=A_COL),
                      vtext("→  Ngân hàng A: 5 tỷ", font_size=38, color=A_COL)).arrange(RIGHT, buff=0.3)
        ansB = VGroup(MathTex("y = 8-5 = 3", font_size=50, color=B_COL),
                      vtext("→  Ngân hàng B: 3 tỷ", font_size=38, color=B_COL)).arrange(RIGHT, buff=0.3)
        grp = VGroup(ansA, ansB).arrange(DOWN, buff=0.5, aligned_edge=LEFT).move_to([0, -1.0, 0])
        if grp.width > 8.4:
            grp.scale_to_fit_width(8.4)
        self.p(Write(ansA), rt=0.8); self.p(Write(ansB), rt=0.8)
        self.ans = grp; self.barx = VGroup(x5, y3)
        self.to(beat_end(i))

    # ---- beat 7: thử lại + CTA ----
    def beat_thulai(self, i):
        self.set_head("⑥ Thử lại")
        self.p(FadeOut(self.ans), rt=0.5)
        chk = MathTex(r"6\%\cdot 5 + 5\%\cdot 3 = 0{,}3 + 0{,}15 = 0{,}45", font_size=44).move_to([0, -0.4, 0])
        if chk.width > 8.4:
            chk.scale_to_fit_width(8.4)
        self.p(Write(chk), rt=1.1)
        ok = vtext("✓ Đúng = 0,45 tỷ = 450 triệu", weight=BOLD, font_size=36, color=GREEN).next_to(chk, DOWN, buff=0.45)
        self.p(FadeIn(ok, scale=1.2), rt=0.7)
        banner = VGroup(
            RoundedRectangle(width=7.6, height=1.5, corner_radius=0.2, color=GOLD, fill_color="#1a1405", fill_opacity=0.92, stroke_width=3),
            vtext("NH A: 5 tỷ   •   NH B: 3 tỷ", weight=BOLD, font_size=40, color=GOLD),
        ).move_to([0, -2.8, 0])
        self.p(GrowFromCenter(banner[0]), Write(banner[1]), rt=0.9)
        cta = vtext("Theo dõi thầy để xem thêm nhiều bài nhé!", font_size=30, color=WHITE).move_to([0, -4.4, 0])
        self.p(FadeIn(cta, shift=UP * 0.25), rt=0.7)
        self.to(beat_end(i)); self.w(0.4)
