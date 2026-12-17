from pathlib import Path
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "docs" / "AirReel_Studio_Қорғау_Презентациясы.pptx"
SHOTS = ROOT / "docs" / "screenshots"
LOGO = ROOT / "public" / "assets" / "logo.png"

# AirReel Studio Dark Theme Palette
BG_DARK = RGBColor(0x0B, 0x0F, 0x17)
CARD_BG = RGBColor(0x14, 0x1B, 0x29)
CARD_ALT = RGBColor(0x19, 0x22, 0x33)
BORDER = RGBColor(0x26, 0x32, 0x48)
LIME = RGBColor(0xD9, 0xF9, 0x50)
WHITE = RGBColor(0xF8, 0xFA, 0xFC)
SLATE = RGBColor(0xCB, 0xD5, 0xE1)
MUTED = RGBColor(0x94, 0xA3, 0xB8)
RED_SOFT = RGBColor(0xF8, 0x71, 0x71)
GREEN_SOFT = RGBColor(0x4A, 0xDE, 0x80)
FONT_MAIN = "Segoe UI"


def set_slide_bg(slide, color=BG_DARK):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_rect(slide, left, top, width, height, fill_color=CARD_BG, border_color=BORDER, radius=True):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE
    shp = slide.shapes.add_shape(shape_type, Inches(left), Inches(top), Inches(width), Inches(height))
    shp.fill.solid()
    shp.fill.fore_color.rgb = fill_color
    if border_color:
        shp.line.color.rgb = border_color
        shp.line.width = Pt(1.2)
    else:
        shp.line.fill.background()
    if radius and len(shp.adjustments) > 0:
        shp.adjustments[0] = 0.05
    return shp


def add_text(
    slide,
    left,
    top,
    width,
    height,
    text,
    size=16,
    bold=False,
    color=WHITE,
    align=PP_ALIGN.LEFT,
    valign=MSO_ANCHOR.TOP,
    font_name=FONT_MAIN,
):
    tb = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = valign
    tf.margin_left = Inches(0.05)
    tf.margin_right = Inches(0.05)
    tf.margin_top = Inches(0.04)
    tf.margin_bottom = Inches(0.04)
    p = tf.paragraphs[0]
    p.alignment = align
    r = p.add_run()
    r.text = text
    r.font.name = font_name
    r.font.size = Pt(size)
    r.font.bold = bold
    r.font.color.rgb = color
    return tb


def add_bullets(slide, left, top, width, height, items, size=15, color=SLATE, space_after=8):
    tb = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = tb.text_frame
    tf.word_wrap = True
    for i, item in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.space_after = Pt(space_after)
        p.line_spacing = 1.2
        if isinstance(item, tuple):
            lead, rest = item
            r1 = p.add_run()
            r1.text = f"• {lead} "
            r1.font.name = FONT_MAIN
            r1.font.size = Pt(size)
            r1.font.bold = True
            r1.font.color.rgb = WHITE
            r2 = p.add_run()
            r2.text = rest
            r2.font.name = FONT_MAIN
            r2.font.size = Pt(size)
            r2.font.color.rgb = color
        else:
            r = p.add_run()
            r.text = f"• {item}"
            r.font.name = FONT_MAIN
            r.font.size = Pt(size)
            r.font.color.rgb = color
    return tb


def add_header(slide, badge, title, slide_num):
    # Top accent pill
    pill = add_rect(slide, 0.65, 0.42, 2.3, 0.36, fill_color=CARD_ALT, border_color=LIME)
    add_text(slide, 0.65, 0.42, 2.3, 0.36, badge, size=11, bold=True, color=LIME, align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)
    add_text(slide, 0.65, 0.85, 11.4, 0.55, title, size=26, bold=True, color=WHITE)
    add_text(slide, 12.1, 0.42, 0.65, 0.36, f"{slide_num}/10", size=12, bold=True, color=MUTED, align=PP_ALIGN.RIGHT)
    # Subtle divider line
    add_rect(slide, 0.65, 1.48, 12.03, 0.025, fill_color=BORDER, border_color=None, radius=False)


def set_notes(slide, text):
    notes = slide.notes_slide
    notes.notes_text_frame.text = text


def build_pptx():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    # --- SLIDE 1: TITLE SLIDE ---
    s1 = prs.slides.add_slide(blank)
    set_slide_bg(s1)
    add_rect(s1, 0.65, 0.55, 12.03, 6.4, fill_color=CARD_BG, border_color=BORDER)
    add_rect(s1, 0.65, 0.55, 12.03, 0.08, fill_color=LIME, border_color=None, radius=False)

    add_text(s1, 1.0, 0.9, 11.33, 0.45, "«Astana IT University» ЖШС колледжі · КМ02 Өндірістік оқыту есебі", size=15, bold=True, color=LIME, align=PP_ALIGN.CENTER)
    s1.shapes.add_picture(str(LOGO), Inches(6.06), Inches(1.55), width=Inches(1.2))
    add_text(s1, 1.0, 2.95, 11.33, 0.85, "AirReel Studio", size=44, bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    add_text(
        s1,
        1.4,
        3.85,
        10.53,
        0.95,
        "Жасанды интеллект негізіндегі қазақша бейне-монтаж және сценарий құрастыру веб-платформасы",
        size=20,
        bold=False,
        color=SLATE,
        align=PP_ALIGN.CENTER,
    )

    add_rect(s1, 1.5, 5.25, 10.33, 1.25, fill_color=CARD_ALT, border_color=BORDER)
    add_text(s1, 1.8, 5.42, 4.8, 0.4, "Тобы: БҚ2503", size=15, bold=True, color=WHITE)
    add_text(s1, 1.8, 5.88, 5.5, 0.4, "Студент: Сарсенбай Ахмет", size=15, bold=False, color=SLATE)
    add_text(s1, 7.2, 5.42, 4.3, 0.4, "Жетекшісі: Таңжарбаева М.А.", size=15, bold=True, color=WHITE, align=PP_ALIGN.RIGHT)
    add_text(s1, 7.2, 5.88, 4.3, 0.4, "Астана, 2026 ж.", size=15, bold=False, color=LIME, align=PP_ALIGN.RIGHT)
    set_notes(s1, "Сәлеметсіздер ме, құрметті комиссия мүшелері! Бүгін мен «AirReel Studio» атты қазақша бейне-монтаж және ИИ сценарий құрастыру веб-платформасын таныстырамын.")

    # --- SLIDE 2: PROBLEM & RELEVANCE ---
    s2 = prs.slides.add_slide(blank)
    set_slide_bg(s2)
    add_header(s2, "01 · ӨЗЕКТІЛІГІ", "Қысқа бейне өндірісіндегі негізгі мәселелер", 2)

    problems = [
        ("01", "Қазақ тіліндегі ЖИ-дің жоқтығы", "Шетелдік платформалар қазақша табиғи сценарий мен караоке-субтитр жасай алмайды — мәтін сөзбе-сөз аударма болып шығады."),
        ("02", "Ақылы шектеулер мен су таңбасы", "Танымал сервистерде HD экспорт, субтитр стильдері және ЖИ функциялары ай сайынғы жазылымды талап етеді."),
        ("03", "Бөлек-бөлек құралдар", "Сценарий жазу, кадр іздеу, монтаж және .SRT экспорты әртүрлі бағдарламада жасалып, көп уақыт алады."),
        ("04", "Ауыр жүйелік талаптар", "Десктоптық редакторлар орнатуды, қуатты компьютерді және күрделі оқуды қажет етеді."),
    ]
    coords = [(0.65, 1.8), (6.8, 1.8), (0.65, 4.45), (6.8, 4.45)]
    for (num, heading, desc), (x, y) in zip(problems, coords):
        add_rect(s2, x, y, 5.88, 2.35, fill_color=CARD_BG, border_color=BORDER)
        add_rect(s2, x + 0.28, y + 0.28, 0.55, 0.42, fill_color=LIME, border_color=None)
        add_text(s2, x + 0.28, y + 0.28, 0.55, 0.42, num, size=14, bold=True, color=BG_DARK, align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)
        add_text(s2, x + 0.98, y + 0.25, 4.65, 0.5, heading, size=18, bold=True, color=WHITE)
        add_text(s2, x + 0.28, y + 0.88, 5.3, 1.25, desc, size=14.5, color=SLATE)
    set_notes(s2, "Нарықты талдау кезінде қазақ тілді авторлар үшін төрт негізгі кедергі анықталды: қазақша ЖИ сценарийдің болмауы, ақылы шектеулер, құралдардың шашыраңқылығы және компьютерге қойылатын жоғары талаптар.")

    # --- SLIDE 3: COMPETITOR COMPARISON ---
    s3 = prs.slides.add_slide(blank)
    set_slide_bg(s3)
    add_header(s3, "02 · САЛЫСТЫРМАЛЫ ТАЛДАУ", "Қолданыстағы платформалармен салыстыру", 3)

    rows_data = [
        ["Критерий", "CapCut", "Premiere Pro", "Canva Video", "AirReel Studio"],
        ["Қазақша ЖИ сценарий", "✗ Жоқ", "✗ Жоқ", "✗ Шектеулі", "✓ Толық қолдау"],
        ["Браузерде орнатусыз", "✓ Иә", "✗ Десктоп", "✓ Иә", "✓ PWA + Оффлайн"],
        ["Қазақша Karaoke/Hormozi", "✗ Қолмен", "✗ Қолмен", "✗ Жоқ", "✓ Автоматты"],
        ["YouTube арна талдау", "✗ Жоқ", "✗ Жоқ", "✗ Жоқ", "✓ Бар (RSS + ИИ)"],
        ["Тегін MP4 / .SRT / ZIP", "✗ Watermark / Pro", "✗ Ақылы", "✗ Pro", "✓ Толық тегін"],
    ]
    tbl_shape = s3.shapes.add_table(len(rows_data), 5, Inches(0.65), Inches(1.85), Inches(12.03), Inches(4.85))
    tbl = tbl_shape.table
    col_widths = [3.23, 2.1, 2.1, 2.1, 2.5]
    for idx, w in enumerate(col_widths):
        tbl.columns[idx].width = Inches(w)

    for r_idx, row in enumerate(rows_data):
        for c_idx, val in enumerate(row):
            cell = tbl.cell(r_idx, c_idx)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell.fill.solid()
            if r_idx == 0:
                cell.fill.fore_color.rgb = CARD_ALT if c_idx < 4 else LIME
            elif c_idx == 4:
                cell.fill.fore_color.rgb = RGBColor(0x18, 0x26, 0x1A)
            else:
                cell.fill.fore_color.rgb = CARD_BG if r_idx % 2 == 1 else CARD_ALT
            p = cell.text_frame.paragraphs[0]
            p.alignment = PP_ALIGN.LEFT if c_idx == 0 else PP_ALIGN.CENTER
            run = p.add_run()
            run.text = val
            run.font.name = FONT_MAIN
            run.font.size = Pt(14 if r_idx == 0 else 13.5)
            run.font.bold = (r_idx == 0 or c_idx in (0, 4))
            if r_idx == 0 and c_idx == 4:
                run.font.color.rgb = BG_DARK
            elif c_idx == 4:
                run.font.color.rgb = GREEN_SOFT
            elif val.startswith("✗"):
                run.font.color.rgb = RED_SOFT
            else:
                run.font.color.rgb = WHITE if r_idx == 0 or c_idx == 0 else SLATE
    set_notes(s3, "Кестеде CapCut, Premiere Pro және Canva-мен салыстыру берілген. AirReel Studio қазақша ИИ сценарий, YouTube арнасын талдау және су таңбасынсыз экспорт бойынша айқын артықшылыққа ие.")

    # --- SLIDE 4: PROJECT GOAL & WORKFLOW ---
    s4 = prs.slides.add_slide(blank)
    set_slide_bg(s4)
    add_header(s4, "03 · ЖОБА МАҚСАТЫ", "Идеядан дайын видеоға дейінгі 3 қадам", 4)

    add_text(
        s4,
        0.65,
        1.72,
        12.03,
        0.65,
        "Мақсаты: кез келген авторға браузер ішінде бір терезеде қазақша сценарий жазып, монтаж жасап, дайын бейнені экспорттау мүмкіндігін беру.",
        size=16,
        color=SLATE,
    )

    steps = [
        ("1-ҚАДАМ", "Идея және ИИ Продюсер", ["Тақырып енгізу немесе YouTube арнасын тіркеу", "4–6 сахналы дайын сториборд", "Диктор мәтіні мен экран тақырыбы", "Pixabay арқылы кадрларды автоматты іздеу"]),
        ("2-ҚАДАМ", "NLE Бейне Редактор", ["Көп жолақты таймлайн (Видео, Текст, Субтитр)", "Сахнаны бөлу (Split), көшіру, Undo/Redo", "4 субтитр стилі: Karaoke, Hormozi, Neon, Classic", "LUT түс сүзгілері және 9:16 ↔ 16:9 формат"]),
        ("3-ҚАДАМ", "Дайын Экспорт", ["Браузерде HD .MP4 видео рендерлеу", ".SRT субтитр файлын жүктеу", "Кадрлар + субтитр .ZIP архиві", "Бұлттық сақтау және .airreel.json резерв"]),
    ]
    for i, (badge, title, items) in enumerate(steps):
        x = 0.65 + i * 4.1
        add_rect(s4, x, 2.55, 3.82, 4.3, fill_color=CARD_BG, border_color=LIME if i == 1 else BORDER)
        add_rect(s4, x + 0.25, 2.8, 1.25, 0.36, fill_color=LIME, border_color=None)
        add_text(s4, x + 0.25, 2.8, 1.25, 0.36, badge, size=11, bold=True, color=BG_DARK, align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)
        add_text(s4, x + 0.25, 3.3, 3.32, 0.5, title, size=19, bold=True, color=WHITE)
        add_bullets(s4, x + 0.25, 3.9, 3.32, 2.75, items, size=14, space_after=10)
    set_notes(s4, "Платформа үш негізгі кезеңнен тұрады: біріншіден, ИИ продюсер тақырып бойынша сториборд құрады; екіншіден, NLE редакторында таймлайн, субтитр мен түс бапталады; үшіншіден, MP4, SRT немесе ZIP форматында жүктеледі.")

    # --- SLIDE 5: ARCHITECTURE ---
    s5 = prs.slides.add_slide(blank)
    set_slide_bg(s5)
    add_header(s5, "04 · АРХИТЕКТУРА", "AirReel Studio жүйелік архитектурасы", 5)

    add_rect(s5, 0.65, 1.75, 8.2, 5.15, fill_color=WHITE, border_color=BORDER)
    s5.shapes.add_picture(str(SHOTS / "00_architecture.png"), Inches(0.75), Inches(1.88), width=Inches(8.0))

    arch_notes = [
        ("Клиенттік бөлік", "Таза HTML5/CSS3/JS + Canvas 2D + MediaRecorder + PWA Service Worker (sw.js)."),
        ("Серверлік шлюз", "Firebase Hosting & Cloud Functions v2 (apiAi, apiMedia, apiAnalyzeChannel) API кілттерін жасырады."),
        ("Дерекқор және API", "OpenAI, Pixabay, YouTube RSS, Cloud Firestore (firestore.rules) және Firebase Auth."),
    ]
    for i, (t, d) in enumerate(arch_notes):
        y = 1.75 + i * 1.78
        add_rect(s5, 9.1, y, 3.58, 1.6, fill_color=CARD_BG, border_color=BORDER)
        add_text(s5, 9.3, y + 0.16, 3.18, 0.4, t, size=16, bold=True, color=LIME)
        add_text(s5, 9.3, y + 0.58, 3.18, 0.9, d, size=13.5, color=SLATE)
    set_notes(s5, "Архитектура үш деңгейден тұрады: клиенттік PWA қосымшасы, Firebase Cloud Functions v2 серверлік API проксиі және сыртқы OpenAI, Pixabay, YouTube, Firestore қызметтері.")

    # --- SLIDE 6: TECH STACK ---
    s6 = prs.slides.add_slide(blank)
    set_slide_bg(s6)
    add_header(s6, "05 · ТЕХНОЛОГИЯЛАР СТЕКІ", "Қолданылған тілдер мен құралдар", 6)

    stack_cards = [
        ("Frontend & UI", ["HTML5 / CSS3 (Dark & Light NLE)", "JavaScript (ES2023+)", "Canvas 2D API & MediaRecorder", "CRC32 / ZIP генераторы", "PWA (sw.js + manifest.json)"]),
        ("Backend (Serverless)", ["Node.js 20 ортасы", "Firebase Cloud Functions v2", "Firebase Hosting (HTTPS + Rewrites)", "Модульдік helpers.js ядросы", "24 сағаттық медиа кэш"]),
        ("ИИ және Сыртқы API", ["OpenAI API (gpt-6-luna / gpt-4o-mini)", "Pixabay REST API (фото + видео)", "YouTube RSS & HTML анализаторы", "CORS-қауіпсіз бинарлық прокси", "Оффлайн локалды генератор"]),
        ("Дерекқор және Сапа", ["Firebase Authentication (Google/Email)", "Cloud Firestore + firestore.rules", "SSRF, XSS, 25 МБ лимит қорғанысы", "Node.js node:test (20 тест)", "100% өткен регрессиялық тестілеу"]),
    ]
    for i, (title, items) in enumerate(stack_cards):
        col = i % 2
        row = i // 2
        x = 0.65 + col * 6.15
        y = 1.75 + row * 2.65
        add_rect(s6, x, y, 5.88, 2.42, fill_color=CARD_BG, border_color=BORDER)
        add_text(s6, x + 0.28, y + 0.18, 5.3, 0.42, title, size=18, bold=True, color=LIME)
        add_bullets(s6, x + 0.28, y + 0.65, 5.3, 1.65, items, size=13.5, space_after=4)
    set_notes(s6, "Жобада артық ауыр фреймворктар қолданылмады — клиент жағы таза JavaScript пен Canvas-та, сервер жағы Node.js 20 және Firebase Cloud Functions v2-де жазылған.")

    # --- SLIDE 7: HOME SCREENSHOT ---
    s7 = prs.slides.add_slide(blank)
    set_slide_bg(s7)
    add_header(s7, "06 · БАСТЫ БЕТ ИНТЕРФЕЙСІ", "ИИ Продюсер, YouTube талдау және Сториборд", 7)

    add_rect(s7, 0.65, 1.75, 8.2, 5.2, fill_color=CARD_BG, border_color=BORDER)
    s7.shapes.add_picture(str(SHOTS / "01_home.png"), Inches(0.75), Inches(1.85), width=Inches(8.0))

    home_feats = [
        ("ИИ Сценарист", "Бір сұраныстан 4–6 сахна, диктор мәтіні және визуалды кілт сөздер құрайды."),
        ("Арна профилі", "YouTube арнасын тіркеп, стиліне сай тақырыптар мен формат ұсынады."),
        ("Жылдам экспорт", "«Ролик ырғағы» шкаласы және бір батырмамен .SRT, ZIP, MP4 жүктеу."),
    ]
    for i, (t, d) in enumerate(home_feats):
        y = 1.75 + i * 1.78
        add_rect(s7, 9.1, y, 3.58, 1.6, fill_color=CARD_BG, border_color=BORDER)
        add_text(s7, 9.3, y + 0.18, 3.18, 0.38, t, size=16, bold=True, color=LIME)
        add_text(s7, 9.3, y + 0.6, 3.18, 0.88, d, size=13.5, color=SLATE)
    set_notes(s7, "Бұл — қосымшаның басты беті. Сол жақта ИИ-чат пен YouTube арнасын тіркеу панелі, оң жақта дайын сториборд картасы мен ролик ырғағы орналасқан.")

    # --- SLIDE 8: NLE EDITOR SCREENSHOTS ---
    s8 = prs.slides.add_slide(blank)
    set_slide_bg(s8)
    add_header(s8, "07 · NLE БЕЙНЕ РЕДАКТОРЫ", "Таймлайн, Караоке субтитр және Түс сүзгілері (LUT)", 8)

    add_rect(s8, 0.65, 1.75, 5.88, 5.15, fill_color=CARD_BG, border_color=BORDER)
    s8.shapes.add_picture(str(SHOTS / "02_editor_subtitles.png"), Inches(0.8), Inches(1.88), width=Inches(5.58))
    add_text(s8, 0.8, 5.65, 5.58, 1.1, "9:16 Reels режимі · Сөз бойынша жарықтанатын «Karaoke ⚡» субтитрі, көп жолақты таймлайн және .SRT экспорт.", size=14, color=SLATE, align=PP_ALIGN.CENTER)

    add_rect(s8, 6.8, 1.75, 5.88, 5.15, fill_color=CARD_BG, border_color=BORDER)
    s8.shapes.add_picture(str(SHOTS / "03_editor_color.png"), Inches(6.95), Inches(1.88), width=Inches(5.58))
    add_text(s8, 6.95, 5.65, 5.58, 1.1, "16:9 YouTube режимі · «Неон» LUT түс сүзгісі, жарықтық/контраст реттегіштері және кино-жолақ (2.35:1).", size=14, color=SLATE, align=PP_ALIGN.CENTER)
    set_notes(s8, "Редактор екі негізгі форматты да қолдайды: сол жақта 9:16 форматындағы Караоке субтитр режимі, оң жақта 16:9 форматындағы Неон түс сүзгісі көрсетілген.")

    # --- SLIDE 9: PROJECT MANAGER, SECURITY & TESTING ---
    s9 = prs.slides.add_slide(blank)
    set_slide_bg(s9)
    add_header(s9, "08 · ҚАУІПСІЗДІК ЖӘНЕ ТЕСТІЛЕУ", "Жобалар менеджері, қорғаныс және сапа бақылауы", 9)

    add_rect(s9, 0.65, 1.75, 6.1, 5.15, fill_color=CARD_BG, border_color=BORDER)
    s9.shapes.add_picture(str(SHOTS / "04_saved_projects.png"), Inches(0.8), Inches(1.92), width=Inches(5.8))
    add_text(s9, 0.8, 5.85, 5.8, 0.9, "Жобалар менеджері: іздеу, көшіру, Firestore бұлтқа сақтау және .airreel.json экспорт/импорт.", size=13.5, color=SLATE, align=PP_ALIGN.CENTER)

    # KPI boxes on right
    add_rect(s9, 7.05, 1.75, 2.7, 1.55, fill_color=CARD_ALT, border_color=LIME)
    add_text(s9, 7.05, 1.92, 2.7, 0.65, "20 / 20", size=34, bold=True, color=LIME, align=PP_ALIGN.CENTER)
    add_text(s9, 7.05, 2.65, 2.7, 0.45, "Автоматты тест өтті", size=14, bold=True, color=WHITE, align=PP_ALIGN.CENTER)

    add_rect(s9, 9.98, 1.75, 2.7, 1.55, fill_color=CARD_ALT, border_color=BORDER)
    add_text(s9, 9.98, 1.92, 2.7, 0.65, "9 қате", size=34, bold=True, color=GREEN_SOFT, align=PP_ALIGN.CENTER)
    add_text(s9, 9.98, 2.65, 2.7, 0.45, "Анықталып түзетілді", size=14, bold=True, color=WHITE, align=PP_ALIGN.CENTER)

    add_rect(s9, 7.05, 3.55, 5.63, 3.35, fill_color=CARD_BG, border_color=BORDER)
    add_text(s9, 7.3, 3.72, 5.1, 0.4, "Қорғаныс және тексерістер (node:test):", size=16, bold=True, color=LIME)
    add_bullets(
        s9,
        7.3,
        4.2,
        5.15,
        2.5,
        [
            ("SSRF қорғанысы:", "тек Pixabay, Vimeo және YouTube хосттарына рұқсат"),
            ("XSS қорғанысы:", "барлық хабарламалар escapeHtml() арқылы тазартылады"),
            ("Прокси лимиті:", "25 МБ өлшем шегі және 15 сек таймаут"),
            ("Firestore Rules:", "иесіне ғана рұқсат және сахна <= 100 тексерісі"),
        ],
        size=13.5,
        space_after=6,
    )
    set_notes(s9, "Жоба 10-практикалық жұмыс аясында толық тестіленді: 9 қауіпсіздік және логикалық қате (SSRF, XSS, өлшем лимиті, JSON импорт) түзетіліп, 20 автоматты тесттің барлығы сәтті өтті.")

    # --- SLIDE 10: CONCLUSION & ROADMAP ---
    s10 = prs.slides.add_slide(blank)
    set_slide_bg(s10)
    add_header(s10, "09 · ҚОРЫТЫНДЫ", "Негізгі нәтижелер және болашақ даму жоспары", 10)

    add_rect(s10, 0.65, 1.8, 5.85, 3.65, fill_color=CARD_BG, border_color=BORDER)
    add_text(s10, 0.95, 2.0, 5.25, 0.45, "Қол жеткізілген нәтижелер", size=20, bold=True, color=LIME)
    add_bullets(
        s10,
        0.95,
        2.58,
        5.25,
        2.6,
        [
            "Қазақ тіліндегі толық циклді ИИ бейне-монтаж веб-платформасы (PWA) жасалды",
            "Нарықтағы шетелдік аналогтардың басты кемшіліктері шешілді",
            "20 автоматты тест (10 backend + 10 frontend) және Firestore ережелерімен расталды",
        ],
        size=15,
        space_after=12,
    )

    add_rect(s10, 6.83, 1.8, 5.85, 3.65, fill_color=CARD_BG, border_color=BORDER)
    add_text(s10, 7.13, 2.0, 5.25, 0.45, "Алдағы даму жоспары", size=20, bold=True, color=WHITE)
    add_bullets(
        s10,
        7.13,
        2.58,
        5.25,
        2.6,
        [
            "Серверлік бұлттық MP4 рендеринг (жоғары жылдамдықты экспорт)",
            "Қазақ тіліндегі нейрондық дауыс синтезі (TTS)",
            "Дайын роликті YouTube Shorts / Instagram-ға тікелей жариялау",
        ],
        size=15,
        space_after=12,
    )

    add_rect(s10, 0.65, 5.75, 12.03, 1.05, fill_color=LIME, border_color=None)
    add_text(
        s10,
        0.65,
        5.75,
        12.03,
        1.05,
        "Назарларыңызға рахмет! Сұрақтарыңыз болса, жауап беруге дайынмын.",
        size=22,
        bold=True,
        color=BG_DARK,
        align=PP_ALIGN.CENTER,
        valign=MSO_ANCHOR.MIDDLE,
    )
    set_notes(s10, "Қорытындылай келе, AirReel Studio жобасы толық жұмыс істейтін, қауіпсіз және тестіленген күйде дайын. Назарларыңызға рахмет! Сұрақтарыңызға жауап беруге дайынмын.")

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(OUT_PATH))
    print(f"Generated: {OUT_PATH} ({OUT_PATH.stat().st_size} bytes)")


if __name__ == "__main__":
    build_pptx()
