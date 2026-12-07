from django.db import models
from django.conf import settings
from django.db.models import Case, When, Value, IntegerField

class Test(models.Model):
    class Category(models.TextChoices):
        BASIC = "basic", "Basic"
        SKILL = "skill", "Skill"

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    category = models.CharField(
        max_length=16,
        choices=Category.choices,
        default=Category.BASIC,
    )
    requires_account = models.BooleanField(default=False)
    is_published = models.BooleanField(default=False)
    is_actual_exam_demo = models.BooleanField(
        default=False,
        verbose_name="Actual Exam Demo",
        help_text="If checked, candidates must complete the official Introduction part before starting Section 1. Otherwise starts directly on Question 1."
    )
    time_limit_seconds = models.PositiveIntegerField(null=True, blank=True)
    scheduled_release_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name="Scheduled Release Date & Time",
        help_text="Optional future date and time when this test will be unlocked for candidates. If set in the future, the test card displays a live countdown timer and a blurred lock preview."
    )
    partner_school = models.ForeignKey(
        'accounts.PartnerSchool',
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='exclusive_tests',
        verbose_name="Exclusive Partner School (Optional)",
        help_text="Leave blank for Global Platform Mock Tests visible to everyone. Select a Partner School to make this test exclusive to that school's enrolled students only."
    )
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def is_released(self):
        """Returns True if test is published and either no release date is set or release date has arrived."""
        if not self.is_published:
            return False
        if self.scheduled_release_at:
            from django.utils import timezone
            return timezone.now() >= self.scheduled_release_at
        return True

    def get_ordered_questions(self):
        """Returns questions ordered by section hierarchy, then order_index, then id.
        Supports both JFT 4-section flow (script_vocab, conversation, listening, reading)
        and SSW Prometric 2-phase flow (Phase 1: audio/typing, Phase 2: occupational/practical).
        """
        return self.questions.select_related('group').prefetch_related('options').annotate(
            sec_order=Case(
                # JFT Sections
                When(section=Question.Section.SCRIPT_VOCAB, then=Value(1)),
                When(section=Question.Section.CONVERSATION, then=Value(2)),
                When(section=Question.Section.LISTENING, then=Value(3)),
                When(section=Question.Section.READING, then=Value(4)),
                # SSW Prometric Phases (Phase 1: Audio/Typing -> Phase 2: Occupational/Practical)
                When(section="audio", then=Value(10)),
                When(section="occupational", then=Value(20)),
                default=Value(30),
                output_field=IntegerField()
            )
        ).order_by('sec_order', 'order_index', 'id')


    def __str__(self):
        return self.title

    class Meta:
        ordering = ['created_at']


class QuestionGroup(models.Model):
    """A shared context (image/audio/instruction) for a group of related questions.
    
    Example: A reading passage image with questions (1), (2), (3) beneath it.
    """
    test = models.ForeignKey(Test, on_delete=models.CASCADE, related_name="question_groups")
    title = models.CharField(
        max_length=255, blank=True,
        help_text="Admin label, e.g. 'Reading Passage 1' or 'Listening Conversation 3'"
    )
    instruction = models.TextField(
        blank=True,
        help_text="Shared instruction for all questions in this group, e.g. 'You are reading a town magazine. Answer questions (1) and (2).'"
    )
    image = models.FileField(upload_to="groups/images/", null=True, blank=True)
    audio = models.FileField(upload_to="groups/audio/", null=True, blank=True)
    audio_script = models.TextField(
        blank=True,
        verbose_name="Audio Script / Dialogue",
        help_text="Shared dialogue script for auto-generating group audio (e.g. [Nanami], [こんにちは], [Keita], [こんにちは])."
    )
    order_index = models.PositiveIntegerField(default=0)

    def __str__(self):
        label = self.title or f"Group #{self.pk}"
        return f"{label} ({self.test.title})"

    class Meta:
        ordering = ['order_index']
        verbose_name = "Question Group"
        verbose_name_plural = "Question Groups"


class Question(models.Model):
    class QuestionType(models.TextChoices):
        TEXT = "text", "Text"
        IMAGE = "image", "Image"
        AUDIO = "audio", "Audio"
        IMAGE_AUDIO = "image_audio", "Image + Audio"
        TYPING = "typing", "Typing (Text Input)"
        AUDIO_TYPING = "audio_typing", "Audio + Typing"

    class Section(models.TextChoices):
        # JFT-Basic 4 Official Sections
        SCRIPT_VOCAB = "script_vocab", "Script and Vocabulary"
        CONVERSATION = "conversation", "Conversation and Expression"
        LISTENING = "listening", "Listening Comprehension"
        READING = "reading", "Reading Comprehension"
        # SSW Prometric CBT Phases
        AUDIO = "audio", "Audio Comprehension & Typing (Phase 1)"
        OCCUPATIONAL = "occupational", "Occupational / Practical Skills (Phase 2)"

    test = models.ForeignKey(Test, on_delete=models.CASCADE, related_name="questions")
    group = models.ForeignKey(
        QuestionGroup, null=True, blank=True,
        on_delete=models.SET_NULL, related_name="questions",
        help_text="To show multiple prompts/questions under one shared image/passage, select or create (+) a Question Group."
    )
    type = models.CharField(max_length=16, choices=QuestionType.choices)
    section = models.CharField(
        max_length=32,
        choices=Section.choices,
        default=Section.SCRIPT_VOCAB,
    )
    instruction = models.TextField(
        blank=True,
        verbose_name="Instruction / Pre-prompt",
        help_text="e.g. How do you write the __underlined__ kanji word in hiragana? Use __word__ to underline specific words."
    )
    prompt = models.TextField(blank=True, help_text="The question text. Use __word__ to underline specific words (e.g. 水道が __こわれた__ ときは).")
    image = models.FileField(upload_to="questions/images/", null=True, blank=True)
    audio = models.FileField(upload_to="questions/audio/", null=True, blank=True)
    audio_script = models.TextField(
        blank=True,
        verbose_name="Audio Script / Dialogue",
        help_text="Dialogue script for auto-generating audio (e.g. [Nanami], [こんにちは], [Keita], [こんにちは])."
    )
    translations = models.JSONField(
        default=dict,
        blank=True,
        help_text="Custom JSON mapping for 10 languages e.g. {'Bengali': '...', 'English': '...', 'Chinese': '...', 'Indonesian': '...'}"
    )
    order_index = models.PositiveIntegerField(default=0)


    @property
    def text(self):
        return self.prompt or self.instruction

    @property
    def resolved_image(self):
        """Returns the question's own image, or falls back to the group's image."""
        if self.image:
            return self.image
        if self.group and self.group.image:
            return self.group.image
        return None

    @property
    def resolved_audio(self):
        """Returns the question's own audio, or falls back to the group's audio."""
        if self.audio:
            return self.audio
        if self.group and self.group.audio:
            return self.group.audio
        return None

    @property
    def resolved_instruction(self):
        """Returns the question's own instruction, or falls back to the group's instruction."""
        if self.instruction:
            return self.instruction
        if self.group and self.group.instruction:
            return self.group.instruction
        return ""


    def _get_default_translations_for_text(self, text_source, text_lower):
        # 1. Illustration / Picture / Vocabulary
        if any(k in text_lower for k in ['illustration', 'picture', 'image', 'イラスト', '絵', 'look at the illustration', 'choose the correct word']):
            return {
                "Bengali": "ছবিটি দেখুন এবং সঠিক শব্দটি নির্বাচন করুন।",
                "English": text_source or "Look at the illustration and choose the correct word.",
                "Chinese": "看插图并选择正确的单词。",
                "Indonesian": "Lihatlah ilustrasi dan pilihlah kata yang benar.",
                "Khmer": "ចូរមើលរូបភាព និងជ្រើសរើសពាក្យដែលត្រឹមត្រូវ។",
                "Mongolian": "Зургийг хараад зөв үгийг сонгоно уу.",
                "Myanmar": "သရုပ်ဖော်ပုံကိုကြည့်၍ မှန်ကန်သောစကားလုံးကို ရွေးချယ်ပါ။",
                "Nepali": "चित्र हेर्नुहोस् र सही शब्द छान्नुहोस्।",
                "Thai": "ดูภาพประกอบแล้วเลือกคำที่ถูกต้อง",
                "Vietnamese": "Hãy nhìn vào tranh minh họa và chọn từ đúng.",
            }

        # 2. Hiragana to Kanji
        if any(k in text_lower for k in ['hiragana word in kanji', 'kanji for the underlined']):
            return {
                "Bengali": "নিচে দাগ দেওয়া হিরাগানা শব্দটি কাঞ্জিতে কীভাবে লিখবেন? সঠিকটি নির্বাচন করুন।",
                "English": text_source or "How do you write the underlined hiragana word in kanji? Choose the correct one.",
                "Chinese": "带有下划线的平假名单词的汉字是什么？请选择正确的答案。",
                "Indonesian": "Bagaimanakah Anda menuliskan kanji dari kata hiragana yang digarisbawahi? Pilihlah yang benar.",
                "Khmer": "តើពាក្យហ៊ីរ៉ាហ្គាណាដែលបានគូសបន្ទាត់ពីក្រោមអាចសរសេរជាកាន់ជើដូចម្តេច? ចូរជ្រើសរើសចម្លើយមួយដែលត្រឹមត្រូវ។",
                "Mongolian": "Доогуур зураастай Хирагана үгийг ханзаар яаж бичих вэ? Зөв зүйлийг сонгоно уу.",
                "Myanmar": "မျဉ်းတားထားသော ဟိရဂဏစကားလုံးကို Kanji ဖြင့် မည်သို့ရေးမည်နည်း။ အမှန်ကိုရွေးပါ။",
                "Nepali": "लाइन लगाइएको हिरागाना शब्दलाई कान्जीमा कसरी लेख्नुहुन्छ? सही उत्तर चयन गर्नुहोस्।",
                "Thai": "คำที่เขียนด้วยฮิรางานะที่ขีดเส้นใต้นี้เขียนเป็นคันจิว่าอย่างไร เลือกข้อที่ถูกต้อง",
                "Vietnamese": "Cụm từ chữ Hiragana gạch chân được viết như thế nào bằng chữ Hán? Hãy chọn đáp án đúng.",
            }

        # 3. Listening / Audio Comprehension
        if any(k in text_lower for k in ['listen', 'audio', 'hearing', 'conversation and answer', '聞いて', '聴解']) or self.section == self.Section.LISTENING or self.type in [self.QuestionType.AUDIO, self.QuestionType.IMAGE_AUDIO]:
            return {
                "Bengali": "কথোপকথনটি মনোযোগ দিয়ে শুনুন এবং সঠিক উত্তরটি নির্বাচন করুন।",
                "English": text_source or "Listen to the audio and choose the correct answer.",
                "Chinese": "听录音并选择正确的答案。",
                "Indonesian": "Dengarkan audio dan pilihlah jawaban yang benar.",
                "Khmer": "ចូរស្តាប់សំឡេង និងជ្រើសរើសចម្លើយដែលត្រឹមត្រូវ។",
                "Mongolian": "Аудиог сонсоод зөв хариултыг сонгоно уу.",
                "Myanmar": "အသံဖိုင်ကို နားထောင်ပြီး မှန်ကန်သောအဖြေကို ရွေးချယ်ပါ။",
                "Nepali": "अडियो सुन्नुहोस् र सही उत्तर छान्नुहोस्।",
                "Thai": "ฟังเสียงแล้วเลือกคำตอบที่ถูกต้อง",
                "Vietnamese": "Lắng nghe đoạn ghi âm và chọn câu trả lời đúng.",
            }

        # 4. Conversation / Expression
        if any(k in text_lower for k in ['conversation', 'dialogue', 'reply', 'response', '会話']) or self.section == self.Section.CONVERSATION:
            return {
                "Bengali": "এই কথোপকথনে সবচেয়ে উপযুক্ত উত্তরটি নির্বাচন করুন।",
                "English": text_source or "Choose the most appropriate reply in this conversation.",
                "Chinese": "选择这段对话中最恰当的回答。",
                "Indonesian": "Pilihlah tanggapan yang paling tepat dalam percakapan ini.",
                "Khmer": "ចូរជ្រើសរើសចម្លើយដែលសមរម្យបំផុតនៅក្នុងការសន្ទនានេះ។",
                "Mongolian": "Энэхүү харилцан ярианд хамгийн тохиромжтой хариултыг сонгоно уу.",
                "Myanmar": "ဤစကားပြောဆိုမှုတွင် အသင့်တော်ဆုံးသော တုံ့ပြန်မှုကို ရွေးချယ်ပါ။",
                "Nepali": "यस कुराकानीमा सबैभन्दा उपयुक्त जवाफ छान्नुहोस्।",
                "Thai": "เลือกคำตอบที่เหมาะสมที่สุดในการสนทนานี้",
                "Vietnamese": "Chọn câu trả lời phù hợp nhất trong đoạn hội thoại này.",
            }

        # 5. Reading Comprehension / Passage
        if any(k in text_lower for k in ['read', 'passage', 'magazine', 'notice', 'flyer', 'article', 'メール', '読解']) or self.section == self.Section.READING:
            return {
                "Bengali": "অনুচ্ছেদ বা বিজ্ঞপ্তিটি মনোযোগ দিয়ে পড়ুন এবং প্রশ্নের উত্তর দিন।",
                "English": text_source or "Read the passage/notice and answer the question.",
                "Chinese": "阅读短文/通知并回答问题。",
                "Indonesian": "Bacalah teks/pengumuman dan jawablah pertanyaannya.",
                "Khmer": "ចូរអានអត្ថបទ/សេចក្តីជូនដំណឹង និងឆ្លើយសំណួរ។",
                "Mongolian": "Эхийг уншаад асуултад хариулна уу.",
                "Myanmar": "စာပိုဒ်ကိုဖတ်ပြီး မေးခွန်းများကို ဖြေဆိုပါ။",
                "Nepali": "अनुच्छेद पढ्नुहोस् र प्रश्नहरूको उत्तर दिनुहोस्।",
                "Thai": "อ่านบทความ/ประกาศแล้วตอบคำถาม",
                "Vietnamese": "Đọc đoạn văn/thông báo và trả lời các câu hỏi.",
            }

        # 6. Fill in the blank / Complete the sentence / Grammar
        if any(k in text_lower for k in ['complete the sentence', 'fill in', 'suitable word', 'particle', '( )', '______']):
            return {
                "Bengali": "বাক্যটি সম্পূর্ণ করার জন্য সবচেয়ে উপযুক্ত বিকল্পটি নির্বাচন করুন।",
                "English": text_source or "Choose the most suitable word or phrase to complete the sentence.",
                "Chinese": "选择最合适的词或短语来完成句子。",
                "Indonesian": "Pilihlah kata atau frasa yang paling tepat untuk melengkapi kalimat.",
                "Khmer": "ចូរជ្រើសរើសពាក្យ ឬឃ្លាដែលស័ក្តិសមបំផុតដើម្បីបំពេញប្រយោគ។",
                "Mongolian": "Өгүүлбэрийг гүйцээхийн тулд хамгийн тохиромжтой үг буюу хэллэгийг сонгоно уу.",
                "Myanmar": "စာကြောင်းကို ပြီးပြည့်စုံစေရန် အသင့်တော်ဆုံး စကားလုံး သို့မဟုတ် စကားစုကို ရွေးချယ်ပါ။",
                "Nepali": "वाक्य पूरा गर्नको लागि सबैभन्दा उपयुक्त शब्द वा वाक्यांश छान्नुहोस्।",
                "Thai": "เลือกคำหรือวลีที่เหมาะสมที่สุดเพื่อเติมเต็มประโยค",
                "Vietnamese": "Chọn từ hoặc cụm từ thích hợp nhất để hoàn thành câu.",
            }

        # 7. Kanji Reading (Underlined Kanji -> Hiragana)
        if any(k in text_lower for k in ['underlined', 'kanji', 'hiragana', '漢字', '下線', '線']) or self.section == self.Section.SCRIPT_VOCAB:
            return {
                "Bengali": "নিচে দাগ দেওয়া কাঞ্জি শব্দটি হিরাগানায় কীভাবে লিখবেন? সঠিকটি নির্বাচন করুন।",
                "English": text_source or "How do you write the underlined kanji word in hiragana? Choose the correct one.",
                "Chinese": "带有下划线的汉字单词的平假名是什么？请选择正确的答案。",
                "Indonesian": "Bagaimanakah Anda menuliskan hiragana dari kanji yang digarisbawahi? Pilihlah yang benar.",
                "Khmer": "តើពាក្យកាន់ជើដែលបានគូសបន្ទាត់ពីក្រោមអាចសរសេរយ៉ាងដូចម្តេចដោយប្រើហ៊ីរ៉ាហ្គាណា? ចូរជ្រើសរើសចម្លើយមួយដែលត្រឹមត្រូវ។",
                "Mongolian": "Доогуур зураастай ханзтай үгийг Хирагана-гаар яаж бичих вэ? Зөв зүйлийг сонгоно уу.",
                "Myanmar": "မျဉ်းတားထားသော Kanji စကားလုံးများကို ဟိရဂဏဖြင့်မည်သို့ရေးမည်နည်း။ အမှန်ကိုရွေးပါ။",
                "Nepali": "लाइन लगाइएको कान्जी शब्दलाई हिरागानामा कसरी लेख्नुहुन्छ? सही उत्तर चयन गर्नुहोस्।",
                "Thai": "คำที่เขียนด้วยคันจิที่ขีดเส้นใต้นี้เขียนเป็นฮิรางานะว่าอย่างไร เลือกข้อที่ถูกต้อง",
                "Vietnamese": "Cụm từ chữ Hán gạch chân được viết như thế nào bằng chữ Hiragana? Hãy chọn đáp án đúng.",
            }

        # 8. General fallback
        return {
            "Bengali": "বিকল্পগুলো থেকে সঠিক উত্তরটি নির্বাচন করুন।",
            "English": text_source or "Choose the correct answer from the options.",
            "Chinese": "从选项中选择正确答案。",
            "Indonesian": "Pilihlah jawaban yang benar dari pilihan yang ada.",
            "Khmer": "ចូរជ្រើសរើសចម្លើយដែលត្រឹមត្រូវពីជម្រើស។",
            "Mongolian": "Сонголтуудаас зөв хариултыг сонгоно уу.",
            "Myanmar": "ရွေးချယ်စရာများထဲမှ မှန်ကန်သောအဖြေကို ရွေးပါ။",
            "Nepali": "विकल्पहरूबाट सही उत्तर छान्नुहोस्।",
            "Thai": "เลือกคำตอบที่ถูกต้องจากตัวเลือก",
            "Vietnamese": "Hãy chọn đáp án đúng từ các lựa chọn.",
        }

    def get_translations(self):
        """Returns a dict of 10 language translations for the instruction/pre-prompt."""
        text_source = (self.instruction or self.prompt or "").strip()
        text_lower = text_source.lower()
        
        base = self._get_default_translations_for_text(text_source, text_lower)
        if isinstance(self.translations, dict) and self.translations:
            base.update(self.translations)
        return base

    def __str__(self):
        return f"{self.get_section_display()} - {self.get_type_display()} Question (Order {self.order_index}) for {self.test.title}"


    class Meta:
        ordering = ['order_index']



class AnswerOption(models.Model):
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name="options")
    label = models.CharField(max_length=255, blank=True)
    image = models.FileField(upload_to="options/images/", null=True, blank=True)
    is_correct = models.BooleanField(default=False)
    order_index = models.PositiveIntegerField(default=0)

    def __str__(self):
        label_text = self.label or "(Image Option)"
        return f"{label_text} ({'Correct' if self.is_correct else 'Incorrect'})"

    class Meta:
        ordering = ['order_index']


class Attempt(models.Model):
    test = models.ForeignKey(Test, on_delete=models.CASCADE, related_name="attempts")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    score = models.PositiveIntegerField()
    total_questions = models.PositiveIntegerField()
    answers = models.JSONField(default=dict)  # {question_id: selected_option_id}
    completed_at = models.DateTimeField(auto_now_add=True)

    @property
    def percentage(self):
        if self.total_questions > 0:
            return round((self.score / self.total_questions) * 100, 1)
        return 0.0

    @property
    def scaled_score(self):
        if self.total_questions > 0:
            pct = self.score / self.total_questions
            return int(round(10 + (pct * 240)))
        return 10


    @property
    def is_passed(self):
        # SSW Skill Evaluation Exam passing threshold is 60%
        if self.test and self.test.category == Test.Category.SKILL:
            return self.percentage >= 60.0
        # JFT-Basic requires scaled score >= 200 (out of 250)
        return self.scaled_score >= 200

    def __str__(self):
        user_str = self.user.username if self.user else "Anonymous"
        return f"Attempt by {user_str} on {self.test.title}: {self.score}/{self.total_questions}"

    class Meta:
        ordering = ['-completed_at']


class Notice(models.Model):
    """Administrative Notice, Exam Alert, Announcement, or PDF Study Material."""
    
    class NoticeType(models.TextChoices):
        GENERAL = "general", "General Notice"
        EXAM_ALERT = "exam_alert", "Exam Alert"
        MATERIAL = "material", "PDF Study Material"
        UPDATE = "update", "System Update"
        EVENT = "event", "Event / Workshop"

    class TargetAudience(models.TextChoices):
        ALL = "all", "All Visitors & Candidates"
        REGISTERED = "registered", "Registered Students Only"
        JFT = "jft", "JFT-Basic Students"
        SSW = "ssw", "SSW Skill Test Students"

    title = models.CharField(
        max_length=255,
        help_text="Headline for the notice or announcement."
    )
    summary = models.TextField(
        blank=True,
        help_text="Short summary preview for notification cards."
    )
    content = models.TextField(
        blank=True,
        help_text="Detailed announcement body (supports markdown and paragraphs)."
    )
    notice_type = models.CharField(
        max_length=32,
        choices=NoticeType.choices,
        default=NoticeType.GENERAL,
        help_text="Category of this notice."
    )
    target_audience = models.CharField(
        max_length=32,
        choices=TargetAudience.choices,
        default=TargetAudience.ALL,
        help_text="Target audience filter."
    )

    # Attachments
    image = models.FileField(
        upload_to="notices/images/",
        null=True,
        blank=True,
        help_text="Banner/Flyer image for the notice or card header."
    )
    pdf_file = models.FileField(
        upload_to="notices/pdfs/",
        null=True,
        blank=True,
        help_text="Downloadable PDF study guide, past questions, or vocabulary sheet."
    )
    file_size_text = models.CharField(
        max_length=64,
        blank=True,
        help_text="Human-readable file size (e.g. '2.4 MB PDF'). Auto-calculated if blank."
    )

    # Related Practice Test or Custom Action Link
    related_test = models.ForeignKey(
        Test,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="notices",
        help_text="Link directly to a specific mock test."
    )
    action_url = models.CharField(
        max_length=500,
        blank=True,
        help_text="Custom link URL (e.g. '/test/8' or external registration portal)."
    )
    action_button_text = models.CharField(
        max_length=64,
        blank=True,
        default="View Details",
        help_text="Action button label (e.g. 'Download PDF Guide', 'Take Mock Test', 'Read Notice')."
    )

    # Display & Priority Controls
    is_active = models.BooleanField(
        default=True,
        help_text="Visible to candidates on public API."
    )
    is_pinned = models.BooleanField(
        default=False,
        help_text="Pin to the top of notice board and show in hero alert banner."
    )
    show_as_popup = models.BooleanField(
        default=False,
        help_text="Show as high-priority popup alert modal when candidates enter site."
    )
    order_index = models.PositiveIntegerField(
        default=0,
        help_text="Display order (lower numbers appear first)."
    )

    # Analytics / Tracking
    views_count = models.PositiveIntegerField(default=0)
    downloads_count = models.PositiveIntegerField(default=0)

    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    expires_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Optional expiration date after which the notice automatically hides."
    )

    def save(self, *args, **kwargs):
        # Auto-compute file size text if PDF is attached and field is blank
        if self.pdf_file and not self.file_size_text:
            try:
                size_bytes = self.pdf_file.size
                if size_bytes < 1024 * 1024:
                    self.file_size_text = f"{size_bytes / 1024:.1f} KB PDF"
                else:
                    self.file_size_text = f"{size_bytes / (1024 * 1024):.1f} MB PDF"
            except Exception:
                self.file_size_text = "PDF Document"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"[{self.get_notice_type_display()}] {self.title}"

    class Meta:
        ordering = ['-is_pinned', 'order_index', '-created_at']
        verbose_name = "Notice & Study Material"
        verbose_name_plural = "Notices & Study Materials"


class CurriculumLesson(models.Model):
    class LessonType(models.TextChoices):
        VOCABULARY = "vocabulary", "Vocabulary"
        KANJI = "kanji", "Kanji"

    class Level(models.TextChoices):
        N5 = "N5", "JLPT N5"
        N4 = "N4", "JLPT N4"

    lesson_type = models.CharField(max_length=20, choices=LessonType.choices, default=LessonType.VOCABULARY)
    level = models.CharField(max_length=10, choices=Level.choices, default=Level.N5)
    lesson_number = models.PositiveIntegerField()
    title = models.CharField(max_length=255)
    title_ja = models.CharField(max_length=255, blank=True)
    description = models.TextField(blank=True)
    items_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['lesson_type', 'level', 'lesson_number']
        unique_together = ('lesson_type', 'level', 'lesson_number')
        verbose_name = "Curriculum Lesson"
        verbose_name_plural = "Curriculum Lessons"

    def __str__(self):
        return f"[{self.level} {self.lesson_type.title()} L{self.lesson_number}] {self.title}"


class CurriculumVocabulary(models.Model):
    lesson = models.ForeignKey(CurriculumLesson, on_delete=models.CASCADE, related_name="vocabularies")
    order_index = models.PositiveIntegerField(default=0)
    word = models.CharField(max_length=120)
    furigana = models.CharField(max_length=120, blank=True)
    romaji = models.CharField(max_length=120, blank=True)
    meaning_en = models.CharField(max_length=300)
    meaning_bn = models.CharField(max_length=300, blank=True)
    translations = models.JSONField(default=dict, blank=True, help_text="7-language meanings: en, id, bn, ne, vi, tl, hi")
    speech = models.CharField(max_length=120, blank=True)
    part_of_speech = models.CharField(max_length=60, blank=True)

    class Meta:
        ordering = ['order_index', 'id']
        verbose_name = "Curriculum Vocabulary"
        verbose_name_plural = "Curriculum Vocabularies"

    def __str__(self):
        return f"{self.word} ({self.meaning_en})"


class CurriculumKanji(models.Model):
    lesson = models.ForeignKey(CurriculumLesson, on_delete=models.CASCADE, related_name="kanjis")
    order_index = models.PositiveIntegerField(default=0)
    character = models.CharField(max_length=30)
    onyomi = models.CharField(max_length=150, blank=True)
    kunyomi = models.CharField(max_length=150, blank=True)
    romaji = models.CharField(max_length=150, blank=True)
    meaning_en = models.CharField(max_length=300)
    meaning_bn = models.CharField(max_length=300, blank=True)
    translations = models.JSONField(default=dict, blank=True, help_text="7-language meanings: en, id, bn, ne, vi, tl, hi")
    speech = models.CharField(max_length=120, blank=True)
    stroke_count = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        ordering = ['order_index', 'id']
        verbose_name = "Curriculum Kanji"
        verbose_name_plural = "Curriculum Kanji Items"

    def __str__(self):
        return f"{self.character} ({self.meaning_en})"


class ExamBook(models.Model):
    class Category(models.TextChoices):
        CIVIL = "civil", "Civil Engineering (土木)"
        ARCHITECTURE = "architecture", "Architecture (建築)"
        LIFELINE = "lifeline", "Lifeline & Facilities (ライフライン・設備)"
        GENERAL = "general", "General / All Fields (共通)"

    class BookType(models.TextChoices):
        TEXTBOOK = "textbook", "Official Textbook (学科・実技テキスト)"
        STUDY_GUIDE = "study_guide", "Condensed Study Guide (学習用・勉強資料)"
        SAMPLE_QUESTIONS = "sample_questions", "Sample Exam Questions (サンプル問題)"

    title = models.CharField(max_length=255)
    title_ja = models.CharField(max_length=255, blank=True)
    category = models.CharField(max_length=30, choices=Category.choices, default=Category.ARCHITECTURE)
    language = models.CharField(max_length=15, default="ja", help_text="e.g. ja, en, bn, vi, id, tl, my, ne, uz, km, si, ta, th, zh-CN, mn")
    language_name = models.CharField(max_length=60, default="日本語", help_text="Display language name like English, বাংলা, 日本語")
    language_flag = models.CharField(max_length=10, default="🇯🇵", blank=True)
    book_type = models.CharField(max_length=30, choices=BookType.choices, default=BookType.TEXTBOOK)
    pdf_url = models.URLField(max_length=500, blank=True, help_text="Direct link to official PDF (e.g. JAC official)")
    local_pdf = models.FileField(upload_to="books_pdf/", blank=True, null=True)
    cover_image = models.ImageField(upload_to="book_covers/", blank=True, null=True)
    cover_image_url = models.URLField(max_length=500, blank=True)
    description = models.TextField(blank=True)
    total_pages = models.PositiveIntegerField(default=120)
    order = models.PositiveIntegerField(default=0)
    is_published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['order', 'id']
        verbose_name = "Exam Book"
        verbose_name_plural = "Exam Books"

    def __str__(self):
        return f"[{self.language_flag} {self.language_name}] {self.title} ({self.get_category_display()})"


class BookTopic(models.Model):
    class TopicType(models.TextChoices):
        CHAPTER = "chapter", "Chapter (章)"
        SECTION = "section", "Key Topic (重要項目)"
        QUESTION = "question", "Important Exam Question (重要問題)"
        SAFETY = "safety", "Safety & Rules (安全・心得)"
        TERMINOLOGY = "terminology", "Key Terminology (専門用語)"

    book = models.ForeignKey(ExamBook, on_delete=models.CASCADE, related_name="topics")
    title = models.CharField(max_length=255)
    title_ja = models.CharField(max_length=255, blank=True)
    page_number = models.PositiveIntegerField(default=1, help_text="Exact page in PDF to jump to")
    topic_type = models.CharField(max_length=20, choices=TopicType.choices, default=TopicType.SECTION)
    summary_text = models.TextField(blank=True, help_text="Key notes, points, question explanation")
    question_options = models.JSONField(blank=True, null=True, help_text="Optional multiple choice options for practice questions")
    correct_answer = models.CharField(max_length=255, blank=True)
    japanese_script = models.TextField(blank=True, help_text="Text to be spoken by Japanese TTS")
    audio_file = models.FileField(upload_to="book_audios/", blank=True, null=True)
    audio_url = models.URLField(max_length=500, blank=True)
    audio_duration = models.CharField(max_length=20, blank=True, default="00:30")
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'page_number', 'id']
        verbose_name = "Book Topic / Question"
        verbose_name_plural = "Book Topics & Questions"

    def __str__(self):
        return f"[P.{self.page_number}] {self.title}"


class HeroBanner(models.Model):
    class ThemeColor(models.TextChoices):
        PURPLE = "purple", "Purple / Indigo (Arcade & Games)"
        ROSE = "rose", "Rose / Japan Red (JFT-Basic)"
        EMERALD = "emerald", "Emerald / Green (SSW Career)"
        AMBER = "amber", "Amber / Gold (Leaderboard / Exam)"
        CYAN = "cyan", "Cyan / Blue (Interactive Lessons)"

    title = models.CharField(max_length=255, help_text="Main heading, e.g. 'Play & Master Japanese in Game Zone'")
    title_highlight = models.CharField(max_length=255, blank=True, help_text="Gradient highlighted text phrase")
    subtitle = models.TextField(blank=True, help_text="Supporting tagline / description")
    badge_text = models.CharField(max_length=150, blank=True, default="NEW FEATURE", help_text="Top badge pill text, e.g. '🎮 GAME ZONE'")
    badge_icon = models.CharField(max_length=50, blank=True, default="gamepad", help_text="gamepad, book, trophy, spark, zap, etc.")
    
    # Desktop picture
    image = models.ImageField(upload_to="hero_banners/", blank=True, null=True, help_text="Desktop banner artwork / image")
    image_url = models.URLField(max_length=500, blank=True, help_text="Optional external/static image URL (e.g. /img/game_banner.jpg)")
    
    # Dedicated Mobile picture
    mobile_image = models.ImageField(upload_to="hero_banners/mobile/", blank=True, null=True, help_text="Dedicated mobile banner image")
    mobile_image_url = models.URLField(max_length=500, blank=True, help_text="Optional external/static mobile image URL")
    
    # Action buttons
    primary_btn_text = models.CharField(max_length=80, default="Explore Now")
    primary_btn_url = models.CharField(max_length=255, default="/game-zone", help_text="Target URL for primary button")
    secondary_btn_text = models.CharField(max_length=80, blank=True, default="View More")
    secondary_btn_url = models.CharField(max_length=255, blank=True, default="/lessons")
    
    theme_color = models.CharField(max_length=30, choices=ThemeColor.choices, default=ThemeColor.PURPLE)
    order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['order', 'id']
        verbose_name = "Hero Banner Slide"
        verbose_name_plural = "Hero Banner Slides"

    def __str__(self):
        return f"[{self.order}] {self.title} ({self.badge_text})"


# ─── JLPT Mock Test Hub Models (N5–N1, 7-Language Explanations) ──────────
class JLPTSet(models.Model):
    class Level(models.TextChoices):
        N5 = "N5", "JLPT N5 (Beginner)"
        N4 = "N4", "JLPT N4 (Elementary)"
        N3 = "N3", "JLPT N3 (Intermediate)"
        N2 = "N2", "JLPT N2 (Pre-Advanced)"
        N1 = "N1", "JLPT N1 (Advanced)"

    level = models.CharField(max_length=4, choices=Level.choices, db_index=True)
    category = models.CharField(
        max_length=64,
        db_index=True,
        help_text="e.g. Vocabulary, Grammar, Kanji, Reading, Mini Test: Vocabulary, Mini Test: Grammar, Mini Test: Mixed",
    )
    external_test_id = models.PositiveIntegerField(
        db_index=True,
        help_text="Original test_id from JLPT JSON dataset for idempotent upserts",
    )
    set_number = models.PositiveIntegerField(default=1)
    title = models.CharField(max_length=255)
    time_limit_seconds = models.PositiveIntegerField(default=1200, help_text="Default 20 minutes per JLPT mock set")
    question_count = models.PositiveIntegerField(default=0)
    answered_count = models.PositiveIntegerField(default=0)
    translated_count = models.PositiveIntegerField(default=0)
    is_published = models.BooleanField(default=True, db_index=True)
    is_ready = models.BooleanField(
        default=False,
        db_index=True,
        help_text="Auto-set to True once all questions in this set have a valid answer_index",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = (("level", "external_test_id"),)
        ordering = ["level", "category", "set_number", "id"]
        indexes = [
            models.Index(fields=["level", "category", "is_ready"]),
            models.Index(fields=["level", "is_ready", "set_number"]),
        ]
        verbose_name = "JLPT Mock Set"
        verbose_name_plural = "JLPT Mock Sets"

    def __str__(self):
        status = "READY" if self.is_ready else "DRAFT"
        return f"[{self.level}] {self.category} — Set {self.set_number} ({status})"


class JLPTPassage(models.Model):
    jlpt_set = models.ForeignKey(JLPTSet, on_delete=models.CASCADE, related_name="passages")
    order_index = models.PositiveIntegerField(default=1)
    body_ja = models.TextField()
    translations = models.JSONField(default=dict, blank=True)

    class Meta:
        unique_together = (("jlpt_set", "order_index"),)
        ordering = ["order_index", "id"]
        verbose_name = "JLPT Reading Passage"
        verbose_name_plural = "JLPT Reading Passages"

    def __str__(self):
        return f"{self.jlpt_set} — Passage #{self.order_index}"


class JLPTQuestion(models.Model):
    jlpt_set = models.ForeignKey(JLPTSet, on_delete=models.CASCADE, related_name="questions")
    passage = models.ForeignKey(
        JLPTPassage,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="questions",
    )
    external_key = models.CharField(
        max_length=64,
        db_index=True,
        help_text="Stable key from JSON (e.g. q_25279 or rs_177) used for zero-breakage translation patching",
    )
    order_index = models.PositiveIntegerField(default=1)
    question_type = models.CharField(max_length=24, default="mcq")
    section = models.CharField(max_length=64, blank=True, default="")
    instruction = models.TextField(blank=True, default="")
    question = models.TextField()
    underline = models.CharField(max_length=255, blank=True, default="")
    options = models.JSONField(default=list)
    answer_index = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
        help_text="1-based correct option index (1..4)",
    )
    answer_text = models.CharField(max_length=255, blank=True, default="")
    hints = models.JSONField(
        default=dict,
        blank=True,
        help_text='Multi-language hints dict: {"en": "...", "bn": "...", "id": "...", "ne": "...", "vi": "...", "tl": "...", "hi": "..."}',
    )
    explanation = models.JSONField(
        default=dict,
        blank=True,
        help_text='Multi-language post-exam explanation dict: {"en": "...", "bn": "...", "id": "...", "ne": "...", "vi": "...", "tl": "...", "hi": "..."}',
    )

    class Meta:
        unique_together = (("jlpt_set", "external_key"),)
        ordering = ["order_index", "id"]
        indexes = [
            models.Index(fields=["jlpt_set", "order_index"]),
            models.Index(fields=["external_key"]),
        ]
        verbose_name = "JLPT Question"
        verbose_name_plural = "JLPT Questions"

    def __str__(self):
        return f"[{self.jlpt_set.level}] {self.external_key}: {self.question[:48]}"


class JLPTAttempt(models.Model):
    jlpt_set = models.ForeignKey(JLPTSet, on_delete=models.CASCADE, related_name="attempts")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="jlpt_attempts",
    )
    score = models.PositiveIntegerField(default=0)
    total_questions = models.PositiveIntegerField(default=0)
    answers = models.JSONField(default=dict, blank=True)
    completed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-completed_at"]
        verbose_name = "JLPT Attempt"
        verbose_name_plural = "JLPT Attempts"

    def __str__(self):
        who = self.user.username if self.user else "Guest"
        return f"{who} — {self.jlpt_set} ({self.score}/{self.total_questions})"


# ─── Learn Japanese Topics (Structured by Topic -> Day/Part -> 7-Lang Words) ───
class LearnTopic(models.Model):
    slug = models.SlugField(max_length=120, unique=True)
    title = models.CharField(max_length=255)
    title_ja = models.CharField(max_length=120, blank=True, default="")
    description = models.TextField(blank=True, default="")
    category = models.CharField(
        max_length=40,
        default="basics",
        db_index=True,
        help_text="basics, kanji, daily_life, travel, conversation",
    )
    icon_text = models.CharField(max_length=12, blank=True, default="あ")
    order_index = models.PositiveIntegerField(default=100)
    lesson_count = models.PositiveIntegerField(default=0)
    word_count = models.PositiveIntegerField(default=0)
    is_published = models.BooleanField(default=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["order_index", "title"]
        verbose_name = "Learn Japanese Topic"
        verbose_name_plural = "Learn Japanese Topics"

    def __str__(self):
        return f"{self.title} ({self.lesson_count} parts, {self.word_count} words)"


class LearnLesson(models.Model):
    topic = models.ForeignKey(LearnTopic, on_delete=models.CASCADE, related_name="lessons")
    external_lesson_id = models.PositiveIntegerField(default=0)
    part_number = models.PositiveIntegerField(default=1)
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, default="")
    word_count = models.PositiveIntegerField(default=0)

    class Meta:
        unique_together = (("topic", "part_number"),)
        ordering = ["part_number", "id"]
        verbose_name = "Learn Japanese Lesson (Day/Part)"
        verbose_name_plural = "Learn Japanese Lessons (Days/Parts)"

    def __str__(self):
        return f"{self.topic.title} — Part {self.part_number}: {self.title}"


class LearnWord(models.Model):
    lesson = models.ForeignKey(LearnLesson, on_delete=models.CASCADE, related_name="words")
    order_index = models.PositiveIntegerField(default=1)
    kanji = models.CharField(max_length=255)
    furigana = models.CharField(max_length=255, blank=True, default="")
    romaji = models.CharField(max_length=255, blank=True, default="")
    meaning_en = models.CharField(max_length=400, blank=True, default="")
    translations = models.JSONField(
        default=dict,
        blank=True,
        help_text='7-language meanings: {"en": "...", "id": "...", "bn": "...", "ne": "...", "vi": "...", "tl": "...", "hi": "..."}',
    )

    class Meta:
        ordering = ["order_index", "id"]
        verbose_name = "Learn Japanese Word"
        verbose_name_plural = "Learn Japanese Words"

    def __str__(self):
        return f"{self.kanji} ({self.meaning_en})"


# ─── Daily Scheduled Live Exams (JFT-Basic & JLPT Conducted in JFT CBT UI) ───
class LiveExamSchedule(models.Model):
    class ExamType(models.TextChoices):
        JFT = "jft", "JFT-Basic Live Exam"
        JLPT = "jlpt", "JLPT Live Exam"

    class JlptLevelMode(models.TextChoices):
        N5 = "N5", "JLPT N5"
        N4 = "N4", "JLPT N4"
        N3 = "N3", "JLPT N3"
        N2 = "N2", "JLPT N2"
        N1 = "N1", "JLPT N1"
        ROTATE = "ROTATE", "Rotate Daily (N5 → N1)"

    exam_type = models.CharField(
        max_length=16,
        choices=ExamType.choices,
        unique=True,
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True)
    daily_start_time = models.TimeField(
        help_text="Daily exam start time in the schedule's timezone (e.g. 21:00:00 for 9:00 PM)."
    )
    timezone_name = models.CharField(
        max_length=64,
        default="Asia/Dhaka",
        help_text="IANA timezone name (e.g. Asia/Dhaka, Asia/Tokyo, UTC).",
    )
    duration_minutes = models.PositiveIntegerField(
        default=60,
        help_text="Total live exam duration in minutes (e.g. 60 for JFT-Basic, 40 for JLPT).",
    )
    questions_per_section = models.PositiveIntegerField(
        default=10,
        help_text="Number of random questions drawn from each of the 4 sections (e.g. 10 × 4 = 40 questions).",
    )
    jlpt_level = models.CharField(
        max_length=12,
        choices=JlptLevelMode.choices,
        default=JlptLevelMode.N4,
        help_text="Used only for JLPT Live Exams. Pick a fixed level or ROTATE daily (N5→N1).",
    )
    reminder_minutes_before = models.PositiveIntegerField(
        default=10,
        help_text="Send pre-exam notification this many minutes before start (default 10).",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["exam_type"]
        verbose_name = "Daily Live Exam Schedule"
        verbose_name_plural = "Daily Live Exam Schedules"

    def __str__(self):
        return f"{self.title} ({self.daily_start_time.strftime('%H:%M')} {self.timezone_name})"


class LiveExamSession(models.Model):
    schedule = models.ForeignKey(
        LiveExamSchedule,
        on_delete=models.CASCADE,
        related_name="sessions",
    )
    exam_type = models.CharField(
        max_length=16,
        choices=LiveExamSchedule.ExamType.choices,
        db_index=True,
    )
    exam_date = models.DateField(db_index=True)
    jlpt_level = models.CharField(max_length=8, blank=True, default="")
    title = models.CharField(max_length=255)
    starts_at = models.DateTimeField(db_index=True)
    ends_at = models.DateTimeField(db_index=True)
    duration_seconds = models.PositiveIntegerField(default=3600)
    question_payload = models.JSONField(
        default=dict,
        blank=True,
        help_text="Frozen randomized question IDs per section for this daily live session.",
    )
    custom_time_override = models.BooleanField(
        default=False,
        help_text="Check this if you manually edited starts_at/ends_at on this specific session so the recurring schedule will not overwrite it.",
    )
    results_announced = models.BooleanField(
        default=False,
        db_index=True,
        help_text="Automatically marked True once post-exam top rankings and next-exam notices are broadcast site-wide.",
    )
    partner_school = models.ForeignKey(
        "accounts.PartnerSchool",
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="live_exam_sessions",
        db_index=True,
        help_text="If set, this live exam is exclusive to enrolled students of this Partner Academy.",
    )
    target_batch = models.CharField(
        max_length=120,
        blank=True,
        default="",
        help_text="Optional batch label for academy live exams (blank = all enrolled students).",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=("exam_type", "exam_date"),
                condition=models.Q(partner_school__isnull=True),
                name="unique_global_daily_live_exam",
            )
        ]
        ordering = ["-exam_date", "starts_at"]
        verbose_name = "Live Exam Session"
        verbose_name_plural = "Live Exam Sessions"

    def __str__(self):
        return f"{self.title} ({self.exam_date})"


class LiveExamRegistration(models.Model):
    session = models.ForeignKey(
        LiveExamSession,
        on_delete=models.CASCADE,
        related_name="registrations",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="live_exam_registrations",
    )
    registered_at = models.DateTimeField(auto_now_add=True)
    registration_notified = models.BooleanField(default=False)
    reminder_10min_sent = models.BooleanField(default=False, db_index=True)

    class Meta:
        unique_together = (("session", "user"),)
        ordering = ["-registered_at"]
        verbose_name = "Live Exam Registration"
        verbose_name_plural = "Live Exam Registrations"

    def __str__(self):
        return f"{self.user.username} -> {self.session}"


class LiveExamAttempt(models.Model):
    session = models.ForeignKey(
        LiveExamSession,
        on_delete=models.CASCADE,
        related_name="attempts",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="live_exam_attempts",
    )
    started_at = models.DateTimeField(auto_now_add=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    is_late_entry = models.BooleanField(default=False)
    late_by_seconds = models.PositiveIntegerField(default=0)
    answers = models.JSONField(default=dict, blank=True)
    correct_count = models.PositiveIntegerField(default=0)
    total_questions = models.PositiveIntegerField(default=0)
    scaled_score = models.PositiveIntegerField(default=0)
    max_score = models.PositiveIntegerField(default=250)
    passed = models.BooleanField(default=False)
    section_breakdown = models.JSONField(default=dict, blank=True)
    is_completed = models.BooleanField(default=False, db_index=True)

    class Meta:
        unique_together = (("session", "user"),)
        ordering = ["-scaled_score", "submitted_at"]
        verbose_name = "Live Exam Attempt"
        verbose_name_plural = "Live Exam Attempts"

    def __str__(self):
        return f"{self.user.username} — {self.session.title} ({self.scaled_score}/{self.max_score})"


class LiveExamNotification(models.Model):
    class Kind(models.TextChoices):
        REGISTERED = "registered", "Registration Confirmed"
        REMINDER_10MIN = "reminder_10min", "10-Minute Reminder"
        LIVE_NOW = "live_now", "Exam Live Now"
        RESULTS_READY = "results_ready", "Exam Results & Rank Ready"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="live_exam_notifications",
    )
    session = models.ForeignKey(
        LiveExamSession,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="notifications",
    )
    kind = models.CharField(max_length=24, choices=Kind.choices, default=Kind.REGISTERED)
    title = models.CharField(max_length=255)
    message = models.TextField()
    action_url = models.CharField(max_length=255, default="/live-exam")
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Live Exam Notification"
        verbose_name_plural = "Live Exam Notifications"

    def __str__(self):
        return f"[{self.kind}] {self.user.username}: {self.title}"


class LiveExamAnnouncement(models.Model):
    """
    Platform-wide public announcement broadcast to EVERY user across the site:
      - live_winners: Top finishers of a completed Daily Live Exam (JFT-Basic or JLPT)
      - next_exam_open: Immediate notice when the next random Live Exam is prepared & open for registration
      - weekly_top10: Weekly Top-10 Champions roundup broadcast once every new week
    """

    class Kind(models.TextChoices):
        LIVE_WINNERS = "live_winners", "Live Exam Winners"
        NEXT_EXAM_OPEN = "next_exam_open", "Next Live Exam Open"
        WEEKLY_TOP10 = "weekly_top10", "Weekly Top 10 Champions"

    kind = models.CharField(max_length=24, choices=Kind.choices, db_index=True)
    session = models.ForeignKey(
        LiveExamSession,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="global_announcements",
    )
    week_key = models.CharField(
        max_length=16,
        blank=True,
        default="",
        db_index=True,
        help_text="ISO week key (e.g. 2026-W49) to prevent duplicate weekly top-10 broadcasts.",
    )
    title = models.CharField(max_length=255)
    message = models.TextField()
    top_winners = models.JSONField(default=list, blank=True)
    action_url = models.CharField(max_length=255, default="/live-exam")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Site-Wide Live Exam & Weekly Announcement"
        verbose_name_plural = "Site-Wide Live Exam & Weekly Announcements"

    def __str__(self):
        return f"[{self.kind}] {self.title}"







