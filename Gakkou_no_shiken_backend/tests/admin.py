from django.contrib import admin, messages
from django.db import models
from django.shortcuts import render, redirect
from django.http import HttpResponse, JsonResponse
from django.urls import path, reverse
from django.utils.html import format_html, escape
from django.utils.safestring import mark_safe
from django.views.decorators.csrf import csrf_exempt
from .models import Test, Question, QuestionGroup, AnswerOption, Attempt, Notice, CurriculumLesson, CurriculumVocabulary, CurriculumKanji, ExamBook, BookTopic, HeroBanner, JLPTSet, JLPTPassage, JLPTQuestion, JLPTAttempt, LearnTopic, LearnLesson, LearnWord, LiveExamSchedule, LiveExamSession, LiveExamRegistration, LiveExamAttempt, LiveExamNotification, LiveExamAnnouncement
from .utils import import_questions_from_csv, generate_sample_csv_string, generate_sample_ssw_csv_string, export_test_questions_to_csv, generate_test_missing_audio_worker
from .audio_logger import get_audio_logs, clear_audio_logs, append_audio_log
from .audio_generator import test_edge_tts_connection, generate_and_save_question_audio_with_details




# ─── Inline: Answer Options inside Question ──────────────────────────
class AnswerOptionInline(admin.TabularInline):
    model = AnswerOption
    extra = 4
    min_num = 2
    fields = ('order_index', 'label', 'image', 'image_preview', 'is_correct')
    readonly_fields = ('image_preview',)
    ordering = ('order_index',)

    def image_preview(self, obj):
        if obj.image:
            return format_html(
                '<div class="admin-preview-container">'
                '<img src="{}" style="max-height:48px; max-width:80px; border-radius:4px; object-fit:contain;" />'
                '</div>',
                obj.image.url
            )
        return format_html('<span class="text-muted font-italic" style="font-size:0.75rem;">No image</span>')
    image_preview.short_description = 'Preview'

    class Media:
        css = {'all': ('css/admin_custom.css',)}


# ─── Inline: Questions inside Test ───────────────────────────────────
class QuestionInline(admin.StackedInline):
    model = Question
    extra = 1
    fields = (
        ('section', 'type', 'order_index'),
        'group',
        'instruction',
        'prompt',
        'audio_script',
        ('image', 'image_preview'),
        ('audio', 'audio_preview'),
        'edit_question_link',
    )


    readonly_fields = ('image_preview', 'audio_preview', 'edit_question_link')
    ordering = ('order_index',)
    raw_id_fields = ('group',)

    def get_queryset(self, request):
        return super().get_queryset(request).select_related('group')

    def image_preview(self, obj):
        if obj.image:
            return format_html(
                '<div class="admin-preview-container">'
                '<img src="{}" class="admin-preview-img" />'
                '</div>',
                obj.image.url
            )
        return format_html('<span class="text-muted font-italic">No image uploaded</span>')
    image_preview.short_description = 'Preview'

    def audio_preview(self, obj):
        if obj.audio:
            return format_html(
                '<div class="admin-preview-container">'
                '<audio controls class="admin-preview-audio" src="{}"></audio>'
                '</div>',
                obj.audio.url
            )
        return format_html('<span class="text-muted font-italic">No audio uploaded</span>')
    audio_preview.short_description = 'Preview'

    def edit_question_link(self, obj):
        if obj.id:
            url = reverse('admin:tests_question_change', args=[obj.id])
            return format_html(
                '<a href="{}" target="_blank" class="btn btn-sm btn-primary">'
                '<i class="fas fa-external-link-alt"></i> Edit Answers &amp; Options'
                '</a>',
                url
            )
        return format_html(
            '<span class="text-muted font-weight-bold" style="font-size:0.85rem;">'
            '<i class="fas fa-info-circle"></i> Save this test first to manage answer options'
            '</span>'
        )
    edit_question_link.short_description = 'Actions'


class QuestionGroupInlineForTest(admin.StackedInline):
    model = QuestionGroup
    extra = 0
    fields = ('title', 'instruction', 'audio_script', ('image', 'image_preview'), ('audio', 'audio_preview'), 'order_index', 'edit_group_link')
    readonly_fields = ('image_preview', 'audio_preview', 'edit_group_link')
    ordering = ('order_index',)

    def image_preview(self, obj):
        if obj.image:
            return format_html(
                '<div class="admin-preview-container">'
                '<img src="{}" style="max-height:80px; max-width:120px; border-radius:4px; object-fit:contain;" />'
                '</div>',
                obj.image.url
            )
        return format_html('<span class="text-muted font-italic" style="font-size:0.75rem;">No image uploaded</span>')
    image_preview.short_description = 'Preview'

    def audio_preview(self, obj):
        if obj.audio:
            return format_html(
                '<div class="admin-preview-container">'
                '<audio controls style="max-width:160px; height:32px;" src="{}"></audio>'
                '</div>',
                obj.audio.url
            )
        return format_html('<span class="text-muted font-italic" style="font-size:0.75rem;">No audio uploaded</span>')
    audio_preview.short_description = 'Audio Preview'

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(q_count=models.Count('questions', distinct=True))

    def edit_group_link(self, obj):
        if obj.id:
            url = reverse('admin:tests_questiongroup_change', args=[obj.id])
            count = getattr(obj, 'q_count', obj.questions.count())
            return format_html(
                '<a href="{}" target="_blank" class="btn btn-sm btn-info">'
                '<i class="fas fa-layer-group"></i> Manage Group &amp; Questions ({} questions)'
                '</a>',
                url, count
            )
        return format_html(
            '<span class="text-muted font-weight-bold" style="font-size:0.85rem;">'
            '<i class="fas fa-info-circle"></i> Save test first to manage group'
            '</span>'
        )
    edit_group_link.short_description = 'Actions'


# ─── TestAdmin ────────────────────────────────────────────────────────
@admin.register(Test)
class TestAdmin(admin.ModelAdmin):
    change_list_template = "admin/tests_changelist.html"
    list_display = (
        'title_display',
        'category',
        'scope_badge',
        'question_count',
        'is_actual_exam_demo',
        'requires_account',
        'is_published',
        'release_status_display',
        'time_limit_display',
        'preview_action',
        'csv_actions',
        'created_at',
    )

    list_editable = ('category', 'is_actual_exam_demo', 'requires_account', 'is_published')
    list_filter = ('category', 'partner_school', 'is_actual_exam_demo', 'requires_account', 'is_published', 'scheduled_release_at')
    search_fields = ('title', 'description')
    inlines = [QuestionGroupInlineForTest, QuestionInline]
    date_hierarchy = 'created_at'
    list_per_page = 20
    save_on_top = True
    actions = ['export_selected_tests_csv', 'generate_missing_audio_action', 'regenerate_all_audio_action']

    class Media:
        css = {'all': ('css/admin_custom.css',)}
        js = ('js/admin_sticky_save.js',)

    def get_queryset(self, request):
        return super().get_queryset(request).select_related('partner_school').annotate(q_count=models.Count('questions', distinct=True))

    readonly_fields = ('manage_questions_link', 'preview_action')

    fieldsets = (
        ('Test Information', {
            'fields': ('title', 'description', 'category', 'is_actual_exam_demo', 'manage_questions_link', 'preview_action'),
            'description': 'Basic details about this practice test and its examination mode.'
        }),
        ('Access, Partner School & Release Schedule', {
            'fields': ('partner_school', 'requires_account', 'is_published', 'scheduled_release_at'),
            'description': 'Leave Exclusive Partner School blank for Global Tests. Select a Partner School to restrict this test ONLY to that school\'s enrolled students.'
        }),
        ('Timer Settings', {
            'fields': ('time_limit_seconds',),
            'classes': ('collapse',),
            'description': 'Optional countdown timer in seconds. Leave blank for unlimited time.'
        }),
    )


    def manage_questions_link(self, obj):
        if obj and obj.id:
            url = reverse('admin:tests_question_changelist') + f'?test__id__exact={obj.id}'
            count = getattr(obj, 'q_count', obj.questions.count())
            return format_html(
                '<a href="{}" target="_blank" class="btn btn-info font-weight-bold">'
                '<i class="fas fa-list-ol"></i> Open Paginated Questions List ({} questions)'
                '</a>',
                url, count
            )
        return format_html('<span class="text-muted">Save test first</span>')
    manage_questions_link.short_description = 'Fast Question Management'


    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path('import-csv/', self.admin_site.admin_view(self.admin_import_csv_view), name='import_questions_csv'),
            path('sample-csv/', self.admin_site.admin_view(self.admin_download_sample_csv_view), name='download_sample_csv'),
            path('sample-ssw-csv/', self.admin_site.admin_view(self.admin_download_sample_ssw_csv_view), name='download_sample_ssw_csv'),
            path('<int:test_id>/export-csv/', self.admin_site.admin_view(self.admin_export_test_csv_view), name='export_test_csv'),
            path('<int:test_id>/generate-audio/', self.admin_site.admin_view(self.admin_generate_test_audio_view), name='generate_test_audio'),
            path('<int:test_id>/audio-hub/', self.admin_site.admin_view(self.admin_test_audio_hub_view), name='test_audio_hub'),
            path('<int:test_id>/generate-single-question-audio/<int:question_id>/', csrf_exempt(self.admin_site.admin_view(self.admin_generate_single_question_audio_api)), name='generate_single_question_audio_api'),
            path('<int:test_id>/test-tts-connection/', csrf_exempt(self.admin_site.admin_view(self.admin_test_tts_connection_api)), name='test_tts_connection_api'),
            path('<int:test_id>/audio-logs/', csrf_exempt(self.admin_site.admin_view(self.admin_test_audio_logs_api)), name='test_audio_logs_api'),
        ]
        return custom_urls + urls

    def admin_test_audio_hub_view(self, request, test_id):
        from django.shortcuts import get_object_or_404
        test_obj = get_object_or_404(Test, pk=test_id)
        questions = test_obj.get_ordered_questions()
        audio_questions = []
        for q in questions:
            has_script = bool(q.audio_script and q.audio_script.strip()) or (
                q.type in [Question.QuestionType.AUDIO, Question.QuestionType.IMAGE_AUDIO, Question.QuestionType.AUDIO_TYPING]
                and bool(q.prompt and q.prompt.strip())
            ) or (
                q.section in [Question.Section.LISTENING, Question.Section.AUDIO]
                and bool(q.prompt and q.prompt.strip())
            )
            if has_script or q.audio:
                audio_questions.append({
                    'id': q.id,
                    'order_index': q.order_index,
                    'section': q.get_section_display(),
                    'type': q.get_type_display(),
                    'prompt': q.prompt or '',
                    'audio_script': q.audio_script or q.prompt,
                    'has_script': has_script,
                    'has_audio': bool(q.audio),
                    'audio_url': q.audio.url if q.audio else None,
                })

        total_questions = questions.count()
        total_audio_needed = len(audio_questions)
        total_generated = sum(1 for q in audio_questions if q['has_audio'])
        completion_pct = round((total_generated / total_audio_needed) * 100) if total_audio_needed > 0 else 100

        context = {
            **self.admin_site.each_context(request),
            'title': f'AI Audio Generation Hub - {test_obj.title}',
            'test_obj': test_obj,
            'audio_questions': audio_questions,
            'total_questions': total_questions,
            'total_audio_needed': total_audio_needed,
            'total_generated': total_generated,
            'completion_pct': completion_pct,
            'opts': self.model._meta,
        }
        return render(request, 'admin/audio_hub.html', context)

    def admin_generate_single_question_audio_api(self, request, test_id, question_id):
        from django.shortcuts import get_object_or_404
        try:
            question = get_object_or_404(Question, pk=question_id, test_id=test_id)
            overwrite = request.POST.get('overwrite') in ['1', 'true', 'yes'] or request.GET.get('overwrite') in ['1', 'true', 'yes']

            ok, msg = generate_and_save_question_audio_with_details(question, overwrite=overwrite)
            if ok:
                append_audio_log(test_id, f"Question #{question.order_index} (ID {question.id}): {msg}", level="success")
                question.refresh_from_db()
                return JsonResponse({
                    'success': True,
                    'message': msg,
                    'audio_url': question.audio.url if question.audio else None,
                    'question_id': question.id,
                    'order_index': question.order_index
                })
            else:
                append_audio_log(test_id, f"Question #{question.order_index} (ID {question.id}) FAILED: {msg}", level="error")
                return JsonResponse({
                    'success': False,
                    'message': msg,
                    'error': msg,
                    'question_id': question.id,
                    'order_index': question.order_index
                })
        except Exception as e:
            append_audio_log(test_id, f"Question (ID {question_id}) Exception: {str(e)}", level="error")
            return JsonResponse({
                'success': False,
                'message': f"Server error: {str(e)}",
                'error': str(e),
                'question_id': question_id
            })

    def admin_test_tts_connection_api(self, request, test_id):
        try:
            ok, msg, latency = test_edge_tts_connection()
            append_audio_log(test_id, f"Diagnostic Test: {msg}", level="success" if ok else "error")
            return JsonResponse({'success': ok, 'message': msg, 'latency': latency})
        except Exception as e:
            return JsonResponse({'success': False, 'message': str(e), 'latency': 0})

    def admin_test_audio_logs_api(self, request, test_id):
        try:
            if request.GET.get('clear') == '1':
                clear_audio_logs(test_id)
                return JsonResponse({'status': 'cleared', 'logs': []})
            logs = get_audio_logs(test_id)
            return JsonResponse({'logs': logs})
        except Exception as e:
            return JsonResponse({'logs': [], 'error': str(e)})

    def admin_generate_test_audio_view(self, request, test_id):
        from django.shortcuts import get_object_or_404
        import threading
        test_obj = get_object_or_404(Test, pk=test_id)
        overwrite = request.GET.get('overwrite', '0') in ['1', 'true', 'yes']
        threading.Thread(
            target=generate_test_missing_audio_worker,
            kwargs={'test_id': test_obj.id, 'overwrite': overwrite},
            daemon=True,
            name=f"AudioWorker-Direct-Test-{test_obj.id}"
        ).start()
        mode_str = "re-generation (overwrite)" if overwrite else "generation"
        self.message_user(
            request,
            f"🔊 AI Audio {mode_str} started in background for '{test_obj.title}'. Audio files will attach automatically.",
            messages.SUCCESS
        )
        return redirect(request.META.get('HTTP_REFERER') or reverse('admin:tests_test_changelist'))

    @admin.action(description="🔊 Generate Missing Audio for Selected Tests (Background)")
    def generate_missing_audio_action(self, request, queryset):
        import threading
        count = queryset.count()
        for test_obj in queryset:
            threading.Thread(
                target=generate_test_missing_audio_worker,
                kwargs={'test_id': test_obj.id, 'overwrite': False},
                daemon=True,
                name=f"AudioWorker-Action-Test-{test_obj.id}"
            ).start()
        self.message_user(
            request,
            f"🔊 Audio generation started in background for {count} test(s). Files will attach automatically.",
            messages.SUCCESS
        )

    @admin.action(description="🔄 Re-generate ALL Audio (Overwrite existing)")
    def regenerate_all_audio_action(self, request, queryset):
        import threading
        count = queryset.count()
        for test_obj in queryset:
            threading.Thread(
                target=generate_test_missing_audio_worker,
                kwargs={'test_id': test_obj.id, 'overwrite': True},
                daemon=True,
                name=f"AudioWorker-Action-Overwrite-Test-{test_obj.id}"
            ).start()
        self.message_user(
            request,
            f"🔄 Audio re-generation started in background for {count} test(s) (overwriting existing audio).",
            messages.SUCCESS
        )

    def admin_download_sample_csv_view(self, request):
        csv_data = generate_sample_csv_string()
        response = HttpResponse(csv_data, content_type='text/csv; charset=utf-8-sig')
        response['Content-Disposition'] = 'attachment; filename="jft_test_questions_template.csv"'
        return response

    def admin_download_sample_ssw_csv_view(self, request):
        csv_data = generate_sample_ssw_csv_string()
        response = HttpResponse(csv_data, content_type='text/csv; charset=utf-8-sig')
        response['Content-Disposition'] = 'attachment; filename="ssw_prometric_test_questions_template.csv"'
        return response

    def admin_export_test_csv_view(self, request, test_id):
        from django.shortcuts import get_object_or_404
        from django.utils.text import slugify
        test_obj = get_object_or_404(Test, pk=test_id)
        csv_data = export_test_questions_to_csv(test_obj)
        safe_title = slugify(test_obj.title) or f"test_{test_id}"
        filename = f"{safe_title}_questions.csv"
        response = HttpResponse(csv_data, content_type='text/csv; charset=utf-8-sig')
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response

    @admin.action(description="📤 Export Selected Tests' Questions to CSV")
    def export_selected_tests_csv(self, request, queryset):
        if queryset.count() == 1:
            return self.admin_export_test_csv_view(request, queryset.first().id)
        import io, csv
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            'test_title', 'group_title', 'section', 'type', 'instruction', 'prompt', 'audio_script',
            'option_1', 'option_2', 'option_3', 'option_4', 'correct_option', 'order_index'
        ])
        for test_obj in queryset:
            for q in test_obj.get_ordered_questions():
                group_title = q.group.title if q.group else ''
                options = list(q.options.all().order_by('order_index', 'id'))
                opt_labels = [opt.label for opt in options]
                while len(opt_labels) < 4:
                    opt_labels.append('')
                correct_idx = 1
                if q.type not in [Question.QuestionType.TYPING, Question.QuestionType.AUDIO_TYPING]:
                    for i, opt in enumerate(options, start=1):
                        if opt.is_correct:
                            correct_idx = i
                            break
                writer.writerow([
                    test_obj.title, group_title, q.section, q.type, q.instruction, q.prompt, q.audio_script,
                    opt_labels[0], opt_labels[1], opt_labels[2], opt_labels[3], str(correct_idx), str(q.order_index)
                ])
        response = HttpResponse(output.getvalue(), content_type='text/csv; charset=utf-8-sig')
        response['Content-Disposition'] = 'attachment; filename="exported_tests_questions.csv"'
        return response

    def admin_import_csv_view(self, request):
        # VERSION MARKER: v3-standalone-2026-08-23
        import sys
        print(f"[CSV-IMPORT v3] Method={request.method} Path={request.path}", file=sys.stderr, flush=True)

        try:
            if request.method == 'POST':
                print("[CSV-IMPORT v3] Processing POST...", file=sys.stderr, flush=True)
                test_id = request.POST.get('test_id')
                clear_existing = str(request.POST.get('clear_existing', '')).lower() in ['true', 'on', '1', 'yes']
                auto_generate_audio = str(request.POST.get('auto_generate_audio', 'true')).lower() in ['true', 'on', '1', 'yes']
                csv_file = request.FILES.get('csv_file')
                print(f"[CSV-IMPORT v3] test_id={test_id}, has_file={csv_file is not None}, clear={clear_existing}, auto_audio={auto_generate_audio}", file=sys.stderr, flush=True)


                if not test_id or not csv_file:
                    return HttpResponse(self._import_result_html(
                        success=False,
                        message="Please select a target test and choose a valid CSV file."
                    ))

                try:
                    test_obj = Test.objects.get(pk=test_id)
                    print(f"[CSV-IMPORT v3] Found test: {test_obj.title}", file=sys.stderr, flush=True)

                    if clear_existing:
                        deleted_q = test_obj.questions.all().delete()
                        deleted_g = test_obj.question_groups.all().delete()
                        print(f"[CSV-IMPORT v3] Cleared existing: questions={deleted_q}, groups={deleted_g}", file=sys.stderr, flush=True)

                    created_count, errors = import_questions_from_csv(test_obj, csv_file, auto_generate_audio=auto_generate_audio, run_in_background=True)
                    print(f"[CSV-IMPORT v3] Import complete: created={created_count}, errors={len(errors)}", file=sys.stderr, flush=True)

                    from tests.signals import invalidate_test_cache
                    invalidate_test_cache(test_obj.id)

                    extra_sections = []

                    if auto_generate_audio:
                        extra_sections.append(
                            f"<div style='margin-top:16px;padding:16px;background:#f5f3ff;border:1px solid #c4b5fd;border-radius:10px;color:#3b0764;'>"
                            f"<div style='display:flex;align-items:center;gap:8px;font-weight:700;font-size:1.05rem;color:#6d28d9;margin-bottom:6px;'>"
                            f"<span>🎙️ AI Audio Generation Hub is Ready</span>"
                            f"</div>"
                            f"<p style='margin:0;font-size:0.9rem;color:#4c1d95;line-height:1.5;'>"
                            f"All questions have been saved instantly without timeouts! Open the <strong>Audio Generation Hub</strong> to generate audio live with a real-time progress bar (0% to 100%), play audio previews, or check real-time logs."
                            f"</p>"
                            f"<div style='margin-top:12px;display:flex;flex-wrap:wrap;gap:8px;'>"
                            f"<a href='/admin/tests/test/{test_obj.id}/audio-hub/' style='display:inline-flex;align-items:center;gap:6px;padding:9px 18px;background:#7c3aed;color:#fff;border-radius:7px;font-size:0.9rem;font-weight:700;text-decoration:none;box-shadow:0 2px 6px rgba(124,58,237,0.3);'>🎧 Open Live Audio Generation Hub →</a>"
                            f"<a href='/admin/tests/question/?test__id__exact={test_obj.id}' style='display:inline-flex;align-items:center;gap:6px;padding:9px 16px;background:#475569;color:#fff;border-radius:7px;font-size:0.9rem;font-weight:600;text-decoration:none;'>📋 View Questions</a>"
                            f"</div>"
                            f"</div>"
                        )

                    if errors:
                        warning_items = "".join(f"<li>{e}</li>" for e in errors[:10])
                        extra_sections.append(f"<div style='margin-top:16px;padding:12px;background:#fef3c7;border:1px solid #f59e0b;border-radius:8px;'><strong>Warnings:</strong><ul style='margin:8px 0 0;'>{warning_items}</ul></div>")

                    return HttpResponse(self._import_result_html(
                        success=True,
                        message=f"Successfully imported {created_count} question(s) into '{test_obj.title}'!",
                        extra_html="".join(extra_sections)
                    ))

                except Test.DoesNotExist:
                    return HttpResponse(self._import_result_html(
                        success=False,
                        message=f"Test with ID '{test_id}' does not exist."
                    ))
                except Exception as e:
                    import traceback
                    tb = traceback.format_exc()
                    print(f"[CSV-IMPORT v3] Import exception: {tb}", file=sys.stderr, flush=True)
                    return HttpResponse(self._import_result_html(
                        success=False,
                        message=f"Import failed: {str(e)}",
                        extra_html=f"<pre style='margin-top:12px;background:#fef2f2;color:#991b1b;padding:12px;border-radius:8px;overflow-x:auto;font-size:0.8rem;'>{tb}</pre>"
                    ))

            # GET request — render the normal Jazzmin template
            tests = Test.objects.all()
            selected_test_id = request.POST.get('test_id') or request.GET.get('test_id')
            context = {
                **self.admin_site.each_context(request),
                'title': 'Bulk Import Questions via CSV',
                'tests': tests,
                'selected_test_id': int(selected_test_id) if selected_test_id and str(selected_test_id).isdigit() else None,
                'opts': self.model._meta,
                'has_view_permission': self.has_view_permission(request),
                'available_apps': self.admin_site.get_app_list(request),
            }
            return render(request, 'admin/csv_import.html', context)

        except Exception as fatal_e:
            import traceback
            tb = traceback.format_exc()
            print(f"[CSV-IMPORT v3] FATAL error: {tb}", file=sys.stderr, flush=True)
            return HttpResponse(self._import_result_html(
                success=False,
                message="A fatal error occurred.",
                extra_html=f"<pre style='margin-top:12px;background:#fef2f2;color:#991b1b;padding:12px;border-radius:8px;overflow-x:auto;font-size:0.8rem;'>{tb}</pre>"
            ))

    @staticmethod
    def _import_result_html(success, message, extra_html=""):
        """Returns a standalone HTML page for import results — no Jazzmin template dependency."""
        color = "#16a34a" if success else "#dc2626"
        icon = "✅" if success else "❌"
        bg = "#f0fdf4" if success else "#fef2f2"
        border = "#86efac" if success else "#fca5a5"
        return (
            f"<!DOCTYPE html><html><head><meta charset='utf-8'><title>CSV Import Result</title>"
            f"<style>body{{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#1a1c23;color:#e2e8f0;margin:0;padding:40px 20px;}}"
            f".card{{max-width:700px;margin:0 auto;background:#2d303a;border-radius:16px;padding:32px;box-shadow:0 8px 32px rgba(0,0,0,0.3);}}"
            f".result{{padding:20px;border-radius:12px;background:{bg};border:1px solid {border};margin-bottom:20px;}}"
            f".result h2{{color:{color};margin:0 0 8px;font-size:1.3rem;}}"
            f".result p{{color:#334155;margin:0;font-size:1rem;}}"
            f".btn{{display:inline-block;padding:10px 24px;border-radius:8px;text-decoration:none;font-weight:600;font-size:0.95rem;margin-right:12px;margin-top:8px;}}"
            f".btn-primary{{background:#2563eb;color:#fff;}}.btn-secondary{{background:#475569;color:#fff;}}"
            f"</style></head><body>"
            f"<div class='card'>"
            f"<div class='result'><h2>{icon} {message}</h2></div>"
            f"{extra_html}"
            f"<div style='margin-top:24px;'>"
            f"<a href='/admin/tests/test/' class='btn btn-primary'>← Back to Tests</a>"
            f"<a href='/admin/tests/test/import-csv/' class='btn btn-secondary'>Import Another CSV</a>"
            f"</div>"
            f"<p style='margin-top:20px;font-size:0.75rem;color:#64748b;'>Deploy version: v3-standalone | {__import__('datetime').datetime.now().isoformat()}</p>"
            f"</div></body></html>"
        )


    def preview_action(self, obj):
        if obj and obj.id:
            import os
            status_text = "Live Preview" if obj.is_published else "Draft Preview"
            status_color = "#0284C7" if obj.is_published else "#D97706"
            route_name = "ssw-test" if getattr(obj, 'category', '') == Test.Category.SKILL else "test"
            frontend_base = (os.environ.get('FRONTEND_URL') or '').strip().rstrip('/')
            if not frontend_base or 'japan-skill-test.vercel.app' in frontend_base:
                frontend_base = 'https://www.gakkounoshiken.site'
            return format_html(
                '<a href="{}/{}/{}?preview=admin" target="_blank" rel="noopener noreferrer" '
                'style="display:inline-flex; align-items:center; gap:4px; background:{}; color:#fff; padding:4px 10px; border-radius:6px; font-weight:700; font-size:0.75rem; text-decoration:none; box-shadow:0 2px 6px rgba(0,0,0,0.2);">'
                '👁️ {}'
                '</a>',
                frontend_base, route_name, obj.id, status_color, status_text
            )
        return format_html('<span class="text-muted">Save first</span>')
    preview_action.short_description = 'CBT Preview'




    def csv_actions(self, obj):
        if not obj or not obj.id:
            return format_html('<span class="text-muted">Save first</span>')
        import_url = reverse('admin:import_questions_csv') + f'?test_id={obj.id}'
        export_url = reverse('admin:export_test_csv', args=[obj.id])
        audio_hub_url = reverse('admin:test_audio_hub', args=[obj.id])
        return format_html(
            '<div style="display:inline-flex; align-items:center; gap:4px;">'
            '<a href="{}" style="display:inline-flex; align-items:center; gap:2px; background:#16a34a; color:#fff; padding:3px 7px; border-radius:5px; font-weight:700; font-size:0.75rem; text-decoration:none; box-shadow:0 1px 3px rgba(0,0,0,0.15);" title="Bulk import questions via CSV">'
            '📥 Import</a>'
            '<a href="{}" style="display:inline-flex; align-items:center; gap:2px; background:#0284c7; color:#fff; padding:3px 7px; border-radius:5px; font-weight:700; font-size:0.75rem; text-decoration:none; box-shadow:0 1px 3px rgba(0,0,0,0.15);" title="Export questions to CSV">'
            '📤 Export</a>'
            '<a href="{}" style="display:inline-flex; align-items:center; gap:2px; background:#7c3aed; color:#fff; padding:3px 7px; border-radius:5px; font-weight:700; font-size:0.75rem; text-decoration:none; box-shadow:0 1px 3px rgba(0,0,0,0.15);" title="Open Live Audio Generation Hub (Progress & Logs)">'
            '🔊 Audio Hub</a>'
            '</div>',
            import_url, export_url, audio_hub_url
        )
    csv_actions.short_description = 'CSV & Audio'

    def title_display(self, obj):
        icon = '🔒' if obj.requires_account else '🌐'
        if not obj.is_published:
            status = '🟡 [DRAFT]'
        elif not obj.is_released:
            status = '⏳ [SCHEDULED]'
        else:
            status = '🟢 [LIVE]'
        return format_html(
            '{} {} <strong>{}</strong>',
            status, icon, obj.title
        )
    title_display.short_description = 'Test'
    title_display.admin_order_field = 'title'

    def scope_badge(self, obj):
        if obj.partner_school:
            return format_html(
                '<span class="badge bg-info text-dark" style="font-size:11px;">🏫 {}</span>',
                obj.partner_school.name,
            )
        return format_html('<span class="badge bg-secondary" style="font-size:11px;">🌐 Global</span>')
    scope_badge.short_description = 'Visibility Scope'
    scope_badge.admin_order_field = 'partner_school__name'

    def release_status_display(self, obj):
        from django.utils import timezone
        if not obj.is_published:
            return format_html('<span style="color:#D97706; font-size:0.75rem; font-weight:700;">Draft (Unpublished)</span>')
        if obj.scheduled_release_at:
            now = timezone.now()
            if now < obj.scheduled_release_at:
                diff = obj.scheduled_release_at - now
                days = diff.days
                hours = int(diff.seconds // 3600)
                mins = int((diff.seconds % 3600) // 60)
                time_str = f"{days}d {hours}h {mins}m" if days > 0 else f"{hours}h {mins}m"
                date_str = obj.scheduled_release_at.strftime('%b %d, %H:%M')
                return format_html(
                    '<span style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:6px; background:#FEF3C7; color:#92400E; border:1px solid #FCD34D; font-size:0.75rem; font-weight:700;" title="Releasing on {}">'
                    '⏳ In {} ({})</span>',
                    obj.scheduled_release_at.strftime('%Y-%m-%d %H:%M:%S'),
                    time_str, date_str
                )
        return format_html('<span style="color:#16A34A; font-size:0.75rem; font-weight:700;">🟢 Live (Unlocked)</span>')
    release_status_display.short_description = 'Release Status'
    release_status_display.admin_order_field = 'scheduled_release_at'


    def question_count(self, obj):
        count = getattr(obj, 'q_count', obj.questions.count())
        empty_class = ' empty' if count == 0 else ''
        return format_html(
            '<span class="admin-badge admin-badge-count{}">{} questions</span>',
            empty_class, count
        )
    question_count.short_description = 'Questions'

    def time_limit_display(self, obj):
        if obj.time_limit_seconds:
            mins = obj.time_limit_seconds // 60
            secs = obj.time_limit_seconds % 60
            if secs:
                return format_html(
                    '<span class="text-muted font-weight-bold">⏱ {}m {}s</span>',
                    mins, secs
                )
            return format_html(
                '<span class="text-muted font-weight-bold">⏱ {} min</span>',
                mins
            )
        return format_html('<span class="text-muted font-italic">∞ Unlimited</span>')
    time_limit_display.short_description = 'Duration'
    time_limit_display.admin_order_field = 'time_limit_seconds'



# ─── QuestionGroupAdmin ──────────────────────────────────────────────
class GroupQuestionInline(admin.StackedInline):
    """Inline for managing questions within a QuestionGroup."""
    model = Question
    fk_name = 'group'
    extra = 1
    fields = (
        ('section', 'type', 'order_index'),
        'test',
        'instruction',
        'prompt',
        'audio_script',
        ('image', 'audio'),
        'edit_question_link',
    )
    readonly_fields = ('edit_question_link',)
    ordering = ('order_index',)

    def edit_question_link(self, obj):
        if obj.id:
            url = reverse('admin:tests_question_change', args=[obj.id])
            count = obj.options.count()
            return format_html(
                '<a href="{}" target="_blank" class="btn btn-sm btn-primary font-weight-bold">'
                '<i class="fas fa-edit"></i> Edit Options &amp; Answers ({} options)'
                '</a>',
                url, count
            )
        return format_html(
            '<span class="text-muted font-italic">'
            '<i class="fas fa-info-circle"></i> Save this group first to manage answer options'
            '</span>'
        )
    edit_question_link.short_description = 'Manage Options'


@admin.register(QuestionGroup)
class QuestionGroupAdmin(admin.ModelAdmin):
    list_display = ('title_display', 'test', 'question_count', 'has_image', 'has_audio', 'order_index')
    list_filter = ('test',)
    search_fields = ('title', 'instruction', 'test__title', 'audio_script')
    inlines = [GroupQuestionInline]
    readonly_fields = ('image_preview', 'audio_preview')
    ordering = ('test', 'order_index')
    save_on_top = True
    actions = ['generate_group_tts_audio_action']

    class Media:
        css = {'all': ('css/admin_custom.css',)}
        js = ('js/admin_sticky_save.js',)

    fieldsets = (
        ('Group Info', {
            'fields': ('test', 'title', 'order_index'),
            'description': 'Create a group to share one image/audio passage across multiple questions.',
        }),
        ('Shared Instruction', {
            'fields': ('instruction',),
            'description': 'This instruction is shown above all questions in this group.',
        }),
        ('Shared Media & AI Audio (TTS)', {
            'fields': ('audio_script', ('audio', 'audio_preview'), ('image', 'image_preview')),
            'description': 'Enter dialogue script [Speaker], [Sentence] to auto-generate speech with AI, or upload files directly.',
        }),
    )

    @admin.action(description="🎤 Generate / Regenerate AI Audio (TTS) from Script")
    def generate_group_tts_audio_action(self, request, queryset):
        from .audio_generator import generate_and_save_group_audio
        count = 0
        failed = 0
        for group in queryset:
            if group.audio_script:
                if generate_and_save_group_audio(group, overwrite=True):
                    count += 1
                else:
                    failed += 1
            else:
                failed += 1
        if count > 0:
            self.message_user(request, f"Successfully generated AI audio for {count} question group(s).", messages.SUCCESS)
        if failed > 0:
            self.message_user(request, f"Could not generate audio for {failed} group(s). Please make sure audio_script is filled.", messages.WARNING)

    def title_display(self, obj):
        return obj.title or f"Group #{obj.pk}"
    title_display.short_description = 'Group'
    title_display.admin_order_field = 'title'

    def get_queryset(self, request):
        return super().get_queryset(request).select_related('test').annotate(q_count=models.Count('questions', distinct=True))

    def question_count(self, obj):
        count = getattr(obj, 'q_count', obj.questions.count())
        empty_class = ' empty' if count == 0 else ''
        return format_html(
            '<span class="admin-badge admin-badge-count{}">{} questions</span>',
            empty_class, count
        )
    question_count.short_description = 'Questions'

    def has_image(self, obj):
        return bool(obj.image)
    has_image.boolean = True
    has_image.short_description = 'Img'

    def has_audio(self, obj):
        return bool(obj.audio)
    has_audio.boolean = True
    has_audio.short_description = 'Audio'

    def image_preview(self, obj):
        if obj.image:
            return format_html(
                '<div class="admin-preview-container">'
                '<img src="{}" class="admin-preview-img" style="max-height:350px; max-width:500px;" />'
                '</div>',
                obj.image.url
            )
        return format_html('<span class="text-muted font-italic">No image uploaded</span>')
    image_preview.short_description = 'Image Preview'

    def audio_preview(self, obj):
        if obj.audio:
            return format_html(
                '<div class="admin-preview-container">'
                '<audio controls src="{}"></audio>'
                '</div>',
                obj.audio.url
            )
        return format_html('<span class="text-muted font-italic">No audio uploaded</span>')
    audio_preview.short_description = 'Audio Preview'


# ─── QuestionAdmin ────────────────────────────────────────────────────
@admin.register(Question)
class QuestionAdmin(admin.ModelAdmin):
    change_list_template = "admin/tests_changelist.html"
    list_display = (
        'prompt_snippet',
        'test',
        'group',
        'section',
        'type_badge',
        'order_index',
        'option_count',
        'image_preview_small',
        'audio_preview_small',
    )

    list_filter = ('test', 'section', 'type', 'group')
    search_fields = ('prompt', 'test__title', 'audio_script')
    inlines = [AnswerOptionInline]
    ordering = ('test', 'order_index')
    readonly_fields = ('image_preview', 'audio_preview')
    list_per_page = 25
    save_on_top = True
    actions = ['generate_tts_audio_action']

    class Media:
        css = {'all': ('css/admin_custom.css',)}
        js = ('js/admin_sticky_save.js',)

    fieldsets = (
        ('Question Content', {
            'fields': ('test', 'group', 'section', 'type', 'instruction', 'prompt', 'order_index'),
            'description': 'Link to a Question Group to share an image/audio passage across multiple questions.',
        }),
        ('AI Voice (TTS) & Media Attachments', {
            'fields': ('audio_script', ('audio', 'audio_preview'), ('image', 'image_preview')),
            'description': 'Provide dialogue script [Speaker], [Sentence] to automatically generate speech with AI, or upload audio/image files.',
        }),
        ('Multi-Language Overlay', {
            'fields': ('translations',),
            'classes': ('collapse',),
            'description': 'Optional custom JSON dictionary mapping languages (English, Chinese, Indonesian, Khmer, Mongolian, Myanmar, Nepali, Thai, Vietnamese) to translations.',
        }),
    )

    @admin.action(description="🎤 Generate / Regenerate AI Audio (TTS) from Script")
    def generate_tts_audio_action(self, request, queryset):
        q_ids = list(queryset.values_list('id', flat=True))
        if len(q_ids) > 3:
            import threading
            test_ids = list(set(queryset.values_list('test_id', flat=True)))
            for tid in test_ids:
                sub_q_ids = list(queryset.filter(test_id=tid).values_list('id', flat=True))
                threading.Thread(
                    target=generate_test_missing_audio_worker,
                    kwargs={'test_id': tid, 'question_ids': sub_q_ids, 'overwrite': True},
                    daemon=True,
                    name=f"AudioWorker-Action-Questions-{tid}"
                ).start()
            self.message_user(
                request,
                f"🔊 Audio generation started in background for {len(q_ids)} question(s). Files will attach automatically without timing out.",
                messages.SUCCESS
            )
        else:
            from .audio_generator import generate_and_save_question_audio
            count = 0
            failed = 0
            for q in queryset:
                if q.audio_script or (q.type in ['audio', 'image_audio', 'audio_typing'] and q.prompt):
                    if generate_and_save_question_audio(q, overwrite=True):
                        count += 1
                    else:
                        failed += 1
                else:
                    failed += 1
            if count > 0:
                self.message_user(request, f"Successfully generated AI audio for {count} question(s).", messages.SUCCESS)
            if failed > 0:
                self.message_user(request, f"Could not generate audio for {failed} question(s). Ensure audio_script or dialogue prompt is set.", messages.WARNING)



    def prompt_snippet(self, obj):
        text = obj.prompt[:60] + '…' if len(obj.prompt) > 60 else obj.prompt
        return format_html('<span title="{}">{}</span>', obj.prompt, text)
    prompt_snippet.short_description = 'Prompt'
    prompt_snippet.admin_order_field = 'prompt'

    def type_badge(self, obj):
        emojis = {'text': '📝', 'image': '🖼️', 'audio': '🎧', 'image_audio': '🖼️🎧'}
        emoji = emojis.get(obj.type, '❓')
        return format_html(
            '<span class="admin-badge admin-badge-type">'
            '{} {}</span>',
            emoji, obj.get_type_display()
        )
    type_badge.short_description = 'Type'
    type_badge.admin_order_field = 'type'

    def get_queryset(self, request):
        return super().get_queryset(request).select_related('test', 'group').prefetch_related('options')

    def option_count(self, obj):
        opts = list(obj.options.all())
        count = len(opts)
        has_correct = any(o.is_correct for o in opts)
        if count == 0:
            return format_html('<span class="admin-badge admin-badge-fail">⚠ None</span>')
        if not has_correct:
            return format_html(
                '<span class="admin-badge admin-badge-fail" title="No correct answer marked!">'
                '⚠ {} (no correct!)</span>', count
            )
        return format_html('<span class="font-weight-bold">{}</span>', count)
    option_count.short_description = 'Options'

    def image_preview_small(self, obj):
        if obj.image:
            return format_html(
                '<img src="{}" style="max-height:36px; max-width:54px; '
                'border-radius:6px; object-fit:cover; box-shadow: 0 1px 3px rgba(0,0,0,0.12);" />',
                obj.image.url
            )
        return format_html('<span class="text-muted">—</span>')
    image_preview_small.short_description = 'Img'

    def audio_preview_small(self, obj):
        if obj.audio:
            return format_html(
                '<audio controls style="max-width:140px; height:28px;" src="{}"></audio>',
                obj.audio.url
            )
        return format_html('<span class="text-muted">—</span>')
    audio_preview_small.short_description = 'Audio'

    def image_preview(self, obj):
        if obj.image:
            return format_html(
                '<div class="admin-preview-container">'
                '<img src="{}" class="admin-preview-img" style="max-height:280px; max-width:420px;" />'
                '</div>',
                obj.image.url
            )
        return format_html('<span class="text-muted font-italic">No image</span>')
    image_preview.short_description = 'Image Preview'

    def audio_preview(self, obj):
        if obj.audio:
            return format_html(
                '<div class="admin-preview-container">'
                '<audio controls src="{}"></audio>'
                '</div>',
                obj.audio.url
            )
        return format_html('<span class="text-muted font-italic">No audio</span>')
    audio_preview.short_description = 'Audio Preview'


# ─── AttemptAdmin ─────────────────────────────────────────────────────
@admin.register(Attempt)
class AttemptAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'test',
        'user_display',
        'score_display',
        'percentage_badge',
        'status_badge',
        'completed_at',
    )
    list_filter = ('test', 'completed_at')
    search_fields = ('user__username', 'user__email', 'test__title')
    readonly_fields = ('test', 'user', 'score', 'total_questions', 'answers', 'completed_at')
    list_per_page = 30
    date_hierarchy = 'completed_at'

    fieldsets = (
        ('Attempt Overview', {
            'fields': ('test', 'user', 'completed_at'),
        }),
        ('Results', {
            'fields': ('score', 'total_questions'),
        }),
        ('Raw Answer Data', {
            'fields': ('answers',),
            'classes': ('collapse',),
            'description': 'JSON mapping of question IDs to selected option IDs.',
        }),
    )

    def user_display(self, obj):
        if obj.user:
            return format_html(
                '<span class="font-weight-bold">'
                '<i class="fas fa-user-circle text-primary"></i> {}</span>',
                obj.user.username
            )
        return format_html(
            '<span class="text-muted font-italic">'
            '<i class="fas fa-user-secret"></i> Anonymous</span>'
        )
    user_display.short_description = 'User'

    def score_display(self, obj):
        return format_html(
            '<span class="font-weight-bold" style="font-size:1rem;">{}</span>'
            '<span class="text-muted"> / {}</span>',
            obj.score, obj.total_questions
        )
    score_display.short_description = 'Score'

    def percentage_badge(self, obj):
        if obj.total_questions > 0:
            pct = (obj.score / obj.total_questions) * 100
            badge_class = 'admin-badge-pass' if pct >= 50 else 'admin-badge-fail'
            return format_html(
                '<span class="admin-badge {}">{}%</span>',
                badge_class, round(pct, 1)
            )
        return '—'
    percentage_badge.short_description = 'Score %'

    def status_badge(self, obj):
        if obj.total_questions > 0:
            pct = (obj.score / obj.total_questions) * 100
            if pct >= 80:
                return format_html('<span class="admin-badge admin-badge-pass">✓ PASS</span>')
            return format_html('<span class="admin-badge admin-badge-fail">✗ FAIL</span>')
        return '—'
    status_badge.short_description = 'Status'


# ─── Notice & Study Material Admin ────────────────────────────────────
@admin.register(Notice)
class NoticeAdmin(admin.ModelAdmin):
    list_display = (
        'title',
        'type_badge',
        'audience_badge',
        'media_indicators',
        'related_test_link',
        'is_active',
        'is_pinned',
        'show_as_popup',
        'views_count',
        'downloads_count',
        'created_at_formatted',
    )
    list_filter = (
        'notice_type',
        'target_audience',
        'is_active',
        'is_pinned',
        'show_as_popup',
        'created_at',
    )
    search_fields = ('title', 'summary', 'content', 'action_url')
    list_editable = ('is_active', 'is_pinned', 'show_as_popup')
    readonly_fields = (
        'image_preview',
        'pdf_preview',
        'views_count',
        'downloads_count',
        'created_at',
        'updated_at',
    )
    actions = ['publish_notices', 'unpublish_notices', 'pin_notices', 'unpin_notices']

    fieldsets = (
        ('Notice Overview', {
            'fields': ('title', 'summary', 'notice_type', 'target_audience'),
            'description': 'Main headline, summary snippet, and classification.'
        }),
        ('Full Announcement Body', {
            'fields': ('content',),
            'description': 'Full detailed announcement text (supports rich paragraphs).'
        }),
        ('Media & PDF Attachments', {
            'fields': (
                ('image', 'image_preview'),
                ('pdf_file', 'pdf_preview'),
                'file_size_text',
            ),
            'description': 'Attach an optional banner image or downloadable PDF study material (past questions, vocabulary lists, etc.).'
        }),
        ('Related Test & Action Button', {
            'fields': (
                'related_test',
                ('action_url', 'action_button_text'),
            ),
            'description': 'Optionally link candidates directly to a mock test or custom registration link.'
        }),
        ('Display & Priority Controls', {
            'fields': (
                ('is_active', 'is_pinned', 'show_as_popup'),
                ('order_index', 'expires_at'),
            ),
            'description': 'Control visibility, pin to the top of notice boards, or show as an urgent popup alert.'
        }),
        ('Analytics & Timestamps', {
            'fields': (
                ('views_count', 'downloads_count'),
                ('created_at', 'updated_at'),
            ),
            'classes': ('collapse',),
            'description': 'System metrics and audit timestamps.'
        }),
    )

    def type_badge(self, obj):
        colors = {
            Notice.NoticeType.MATERIAL: ('#3B82F6', '#EFF6FF', 'fas fa-file-pdf'),
            Notice.NoticeType.EXAM_ALERT: ('#DC2626', '#FEF2F2', 'fas fa-exclamation-triangle'),
            Notice.NoticeType.UPDATE: ('#10B981', '#ECFDF5', 'fas fa-sync-alt'),
            Notice.NoticeType.EVENT: ('#8B5CF6', '#F5F3FF', 'fas fa-calendar-alt'),
            Notice.NoticeType.GENERAL: ('#64748B', '#F8FAFC', 'fas fa-bullhorn'),
        }
        color, bg, icon = colors.get(obj.notice_type, ('#64748B', '#F8FAFC', 'fas fa-info-circle'))
        return format_html(
            '<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:6px;font-size:0.75rem;font-weight:700;color:{};background:{};border:1px solid {};">'
            '<i class="{}"></i> {}</span>',
            color, bg, color, icon, obj.get_notice_type_display()
        )
    type_badge.short_description = 'Type'

    def audience_badge(self, obj):
        return format_html(
            '<span style="padding:2px 6px;border-radius:4px;font-size:0.7rem;font-weight:600;background:#F1F5F9;color:#334155;">{}</span>',
            obj.get_target_audience_display()
        )
    audience_badge.short_description = 'Audience'

    def media_indicators(self, obj):
        icons = []
        if obj.image:
            icons.append('<span style="color:#0284C7;font-size:0.8rem;" title="Has Image Banner"><i class="fas fa-image"></i> Image</span>')
        if obj.pdf_file:
            size = escape(obj.file_size_text or 'PDF')
            icons.append(f'<span style="color:#DC2626;font-size:0.8rem;" title="Has PDF Material: {size}"><i class="fas fa-file-pdf"></i> {size}</span>')
        if not icons:
            return format_html('<span style="color:#94A3B8;font-size:0.75rem;">Text only</span>')
        return mark_safe('&nbsp;|&nbsp;'.join(icons))
    media_indicators.short_description = 'Attachments'

    def related_test_link(self, obj):
        if obj.related_test:
            url = reverse('admin:tests_test_change', args=[obj.related_test.pk])
            return format_html('<a href="{}" style="font-weight:600;"><i class="fas fa-file-alt text-primary"></i> {}</a>', url, obj.related_test.title)
        if obj.action_url:
            return format_html('<span style="font-size:0.75rem;color:#64748B;"><i class="fas fa-link"></i> {}</span>', obj.action_url[:24] + '...')
        return '—'
    related_test_link.short_description = 'Link / Test'

    def created_at_formatted(self, obj):
        return obj.created_at.strftime('%Y-%m-%d %H:%M')
    created_at_formatted.short_description = 'Posted'

    def image_preview(self, obj):
        if obj.image:
            return format_html(
                '<div style="margin-top:4px;">'
                '<img src="{}" style="max-height:180px; max-width:320px; border-radius:8px; border:1px solid #CBD5E1; object-fit:cover;" />'
                '<div style="margin-top:4px; font-size:0.75rem; color:#64748B;">URL: <a href="{}" target="_blank">Open Full Image ↗</a></div>'
                '</div>',
                obj.image.url, obj.image.url
            )
        return format_html('<span style="color:#94A3B8; font-size:0.8rem;">No image uploaded</span>')
    image_preview.short_description = 'Image Preview'

    def pdf_preview(self, obj):
        if obj.pdf_file:
            return format_html(
                '<div style="margin-top:4px; display:flex; align-items:center; gap:8px; padding:8px 12px; background:#FEF2F2; border:1px solid #FCA5A5; border-radius:6px; max-width:400px;">'
                '<i class="fas fa-file-pdf text-danger" style="font-size:1.5rem;"></i>'
                '<div>'
                '<div style="font-weight:700; font-size:0.85rem; color:#991B1B;">{}</div>'
                '<div style="font-size:0.75rem; color:#64748B;">{}</div>'
                '<a href="{}" target="_blank" style="font-size:0.75rem; font-weight:700; color:#DC2626; text-decoration:underline;">Download / View PDF ↗</a>'
                '</div>'
                '</div>',
                obj.pdf_file.name.split('/')[-1],
                obj.file_size_text or 'Attached PDF',
                obj.pdf_file.url
            )
        return format_html('<span style="color:#94A3B8; font-size:0.8rem;">No PDF file attached</span>')
    pdf_preview.short_description = 'PDF Material Preview'

    # Bulk Actions
    def publish_notices(self, request, queryset):
        count = queryset.update(is_active=True)
        self.message_user(request, f"Successfully published {count} notice(s).", messages.SUCCESS)
    publish_notices.short_description = "✓ Publish selected notices"

    def unpublish_notices(self, request, queryset):
        count = queryset.update(is_active=False)
        self.message_user(request, f"Successfully unpublished {count} notice(s).", messages.WARNING)
    unpublish_notices.short_description = "✗ Unpublish selected notices"

    def pin_notices(self, request, queryset):
        count = queryset.update(is_pinned=True)
        self.message_user(request, f"Successfully pinned {count} notice(s) to the top.", messages.SUCCESS)
    pin_notices.short_description = "📌 Pin selected notices to top"

    def unpin_notices(self, request, queryset):
        count = queryset.update(is_pinned=False)
        self.message_user(request, f"Successfully unpinned {count} notice(s).", messages.INFO)
    unpin_notices.short_description = "Unpin selected notices"


# ─── Curriculum Admin ──────────────────────────────────────────────
class CurriculumVocabularyInline(admin.TabularInline):
    model = CurriculumVocabulary
    extra = 0
    fields = ('order_index', 'word', 'furigana', 'romaji', 'meaning_en', 'meaning_bn', 'speech')
    ordering = ('order_index',)

class CurriculumKanjiInline(admin.TabularInline):
    model = CurriculumKanji
    extra = 0
    fields = ('order_index', 'character', 'onyomi', 'kunyomi', 'romaji', 'meaning_en', 'meaning_bn')
    ordering = ('order_index',)

@admin.register(CurriculumLesson)
class CurriculumLessonAdmin(admin.ModelAdmin):
    list_display = ('id', 'lesson_type', 'level', 'lesson_number', 'title', 'items_count')
    list_filter = ('lesson_type', 'level')
    search_fields = ('title', 'title_ja')
    ordering = ('lesson_type', 'level', 'lesson_number')
    list_per_page = 30

    def get_inlines(self, request, obj):
        if obj and obj.lesson_type == CurriculumLesson.LessonType.VOCABULARY:
            return [CurriculumVocabularyInline]
        elif obj and obj.lesson_type == CurriculumLesson.LessonType.KANJI:
            return [CurriculumKanjiInline]
        return []

@admin.register(CurriculumVocabulary)
class CurriculumVocabularyAdmin(admin.ModelAdmin):
    list_display = ('id', 'lesson', 'order_index', 'word', 'furigana', 'meaning_en', 'meaning_bn')
    list_filter = ('lesson__level', 'lesson__lesson_type')
    search_fields = ('word', 'furigana', 'romaji', 'meaning_en', 'meaning_bn')
    ordering = ('lesson', 'order_index')
    list_per_page = 30

    def get_queryset(self, request):
        return super().get_queryset(request).select_related('lesson')

@admin.register(CurriculumKanji)
class CurriculumKanjiAdmin(admin.ModelAdmin):
    list_display = ('id', 'lesson', 'order_index', 'character', 'onyomi', 'kunyomi', 'meaning_en', 'meaning_bn')
    list_filter = ('lesson__level', 'lesson__lesson_type')
    search_fields = ('character', 'onyomi', 'kunyomi', 'romaji', 'meaning_en', 'meaning_bn')
    ordering = ('lesson', 'order_index')
    list_per_page = 30

    def get_queryset(self, request):
        return super().get_queryset(request).select_related('lesson')


# ─── Exam Books & Topics Admin ───────────────────────────────────────
class BookTopicInline(admin.TabularInline):
    model = BookTopic
    extra = 1
    fields = ('order', 'page_number', 'topic_type', 'title', 'title_ja', 'audio_file')
    ordering = ('order', 'page_number')


@admin.register(ExamBook)
class ExamBookAdmin(admin.ModelAdmin):
    list_display = ('id', 'language_flag', 'language_name', 'title', 'category', 'book_type', 'total_pages', 'is_published')
    list_filter = ('category', 'language', 'book_type', 'is_published')
    search_fields = ('title', 'title_ja', 'description')
    ordering = ('order', 'category', 'language')
    inlines = [BookTopicInline]
    list_per_page = 30


@admin.register(BookTopic)
class BookTopicAdmin(admin.ModelAdmin):
    list_display = ('id', 'book', 'page_number', 'topic_type', 'title', 'title_ja', 'audio_duration')
    list_filter = ('topic_type', 'book__category', 'book__language')
    search_fields = ('title', 'title_ja', 'summary_text', 'japanese_script')
    ordering = ('book', 'order', 'page_number')
    list_per_page = 30

    def get_queryset(self, request):
        return super().get_queryset(request).select_related('book')


@admin.register(HeroBanner)
class HeroBannerAdmin(admin.ModelAdmin):
    list_display = ('id', 'order', 'title', 'badge_text', 'theme_color', 'primary_btn_url', 'image_preview_thumb', 'is_active')
    list_editable = ('order', 'is_active')
    list_filter = ('theme_color', 'is_active')
    search_fields = ('title', 'title_highlight', 'subtitle', 'badge_text')
    ordering = ('order', 'id')

    def image_preview_thumb(self, obj):
        img_url = obj.image.url if obj.image else (obj.image_url or obj.mobile_image_url or None)
        if img_url:
            return format_html(
                '<img src="{}" style="max-height:40px; max-width:80px; border-radius:6px; object-fit:cover;" />',
                img_url
            )
        return format_html('<span style="color:#94a3b8; font-size:11px;">No image</span>')
    image_preview_thumb.short_description = "Image Preview"


# ─── JLPT Mock Test Hub Admin (with 1-Click JSON Upload & Translation Patcher) ───
@admin.register(JLPTSet)
class JLPTSetAdmin(admin.ModelAdmin):
    change_list_template = "admin/jlpt_changelist.html"
    list_display = (
        'id',
        'level_badge',
        'category',
        'set_number',
        'title',
        'progress_badge',
        'is_ready',
        'is_published',
        'updated_at',
    )
    list_editable = ('is_published',)
    list_filter = ('level', 'category', 'is_ready', 'is_published')
    search_fields = ('title', 'category', 'external_test_id')
    ordering = ('level', 'category', 'set_number')
    list_per_page = 30

    def level_badge(self, obj):
        colors = {
            'N5': '#10b981',
            'N4': '#0ea5e9',
            'N3': '#f59e0b',
            'N2': '#f97316',
            'N1': '#e11d48',
        }
        bg = colors.get(obj.level, '#64748b')
        return format_html(
            '<span style="background:{};color:#fff;padding:2px 8px;border-radius:6px;font-weight:800;font-size:11px;">{}</span>',
            bg, obj.level
        )
    level_badge.short_description = 'Level'
    level_badge.admin_order_field = 'level'

    def progress_badge(self, obj):
        if obj.is_ready:
            return format_html(
                '<span style="color:#16a34a;font-weight:700;">✅ {}/{} graded ({} explained)</span>',
                obj.answered_count, obj.question_count, obj.translated_count
            )
        return format_html(
            '<span style="color:#d97706;font-weight:600;">⏳ {}/{} graded ({} explained)</span>',
            obj.answered_count, obj.question_count, obj.translated_count
        )
    progress_badge.short_description = 'Translation & Answer Status'

    def get_urls(self):
        urls = super().get_urls()
        custom = [
            path('import-json/', self.admin_site.admin_view(self.admin_import_jlpt_json_view), name='jlpt_import_json'),
        ]
        return custom + urls

    def admin_import_jlpt_json_view(self, request):
        import json
        from django.db import transaction
        from .jlpt_importer import import_jlpt_json_data

        result_summary = None
        clear_summary = None
        error_msg = None

        if request.method == 'POST':
            action = (request.POST.get('action') or 'import').strip()

            if action == 'clear_level':
                clear_lvl = (request.POST.get('clear_level') or '').strip().upper()
                if clear_lvl not in ('N5', 'N4', 'N3', 'N2', 'N1'):
                    error_msg = f"Invalid JLPT level '{clear_lvl}'."
                else:
                    try:
                        with transaction.atomic():
                            sets_qs = JLPTSet.objects.filter(level=clear_lvl)
                            set_count = sets_qs.count()
                            q_count = JLPTQuestion.objects.filter(jlpt_set__level=clear_lvl).count()
                            # Fast cascade delete without rendering 10k+ HTML confirmation rows
                            sets_qs.delete()
                        clear_summary = {
                            'level': clear_lvl,
                            'sets_deleted': set_count,
                            'questions_deleted': q_count,
                        }
                        self.message_user(
                            request,
                            f"Cleared {clear_lvl}: deleted {set_count} set(s) and {q_count} question(s).",
                            messages.SUCCESS,
                        )
                    except Exception as exc:
                        error_msg = f"Failed to clear {clear_lvl}: {exc}"
            else:
                files = request.FILES.getlist('json_files')
                level_override = (request.POST.get('level_override') or '').strip().upper() or None
                if not files:
                    error_msg = "Please select one or more JLPT JSON files to upload."
                else:
                    totals = {
                        'files_processed': 0,
                        'sets_created': 0,
                        'sets_updated': 0,
                        'questions_created': 0,
                        'questions_updated': 0,
                        'unmatched_keys': 0,
                    }
                    try:
                        for f in files:
                            raw = f.read().decode('utf-8-sig')
                            payload = json.loads(raw)
                            # Safety guard: prevent accidentally importing e.g. N1_all.json into N5
                            if level_override and isinstance(payload, dict):
                                file_lvl = str(payload.get('level') or '').strip().upper()
                                if file_lvl in ('N5', 'N4', 'N3', 'N2', 'N1') and file_lvl != level_override:
                                    raise ValueError(
                                        f"Level mismatch in '{f.name}': file is {file_lvl}, but Level Override was set to {level_override}. "
                                        f"Leave Level Override on 'Auto-detect from JSON' to avoid mixing levels."
                                    )
                            part = import_jlpt_json_data(payload, level_override=level_override)
                            totals['files_processed'] += 1
                            for k in ('sets_created', 'sets_updated', 'questions_created', 'questions_updated', 'unmatched_keys'):
                                totals[k] += part.get(k, 0)
                        result_summary = totals
                        self.message_user(
                            request,
                            f"Uploaded {totals['files_processed']} file(s): "
                            f"+{totals['sets_created']} sets created, {totals['sets_updated']} sets updated, "
                            f"+{totals['questions_created']} questions created, {totals['questions_updated']} questions patched.",
                            messages.SUCCESS,
                        )
                    except Exception as exc:
                        error_msg = f"Import failed: {exc}"

        level_stats = []
        for lvl in ['N5', 'N4', 'N3', 'N2', 'N1']:
            level_stats.append({
                'level': lvl,
                'total_sets': JLPTSet.objects.filter(level=lvl).count(),
                'ready_sets': JLPTSet.objects.filter(level=lvl, is_ready=True).count(),
                'total_questions': JLPTQuestion.objects.filter(jlpt_set__level=lvl).count(),
                'answered_questions': JLPTQuestion.objects.filter(jlpt_set__level=lvl, answer_index__isnull=False).count(),
            })

        context = {
            **self.admin_site.each_context(request),
            'title': 'Upload / Patch JLPT Mock Tests & Translations (JSON)',
            'opts': self.model._meta,
            'result_summary': result_summary,
            'clear_summary': clear_summary,
            'error_msg': error_msg,
            'level_stats': level_stats,
        }
        return render(request, 'admin/jlpt_json_import.html', context)


@admin.register(JLPTQuestion)
class JLPTQuestionAdmin(admin.ModelAdmin):
    list_display = ('id', 'jlpt_set', 'external_key', 'order_index', 'section', 'answer_index', 'has_explanations', 'short_question')
    list_filter = ('jlpt_set__level', 'jlpt_set__category', 'question_type')
    search_fields = ('external_key', 'question', 'underline', 'answer_text')
    raw_id_fields = ('jlpt_set', 'passage')
    list_per_page = 30

    def get_queryset(self, request):
        return super().get_queryset(request).select_related('jlpt_set')

    def has_explanations(self, obj):
        return bool(obj.explanation and any(str(v).strip() for v in obj.explanation.values()))
    has_explanations.boolean = True
    has_explanations.short_description = 'Explained'

    def short_question(self, obj):
        return (obj.question or '')[:70]
    short_question.short_description = 'Question'


@admin.register(JLPTAttempt)
class JLPTAttemptAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'jlpt_set', 'score', 'total_questions', 'completed_at')
    list_filter = ('jlpt_set__level', 'completed_at')
    search_fields = ('user__username', 'jlpt_set__title')
    raw_id_fields = ('jlpt_set', 'user')
    list_per_page = 30


# ─── Learn Japanese Topics & 7-Language Translation Patcher Admin ───────
@admin.register(LearnTopic)
class LearnTopicAdmin(admin.ModelAdmin):
    change_list_template = "admin/learn_changelist.html"
    list_display = ('id', 'order_index', 'icon_text', 'title', 'title_ja', 'category', 'lesson_count', 'word_count', 'is_published')
    list_editable = ('order_index', 'is_published')
    list_filter = ('category', 'is_published')
    search_fields = ('title', 'title_ja', 'slug')
    ordering = ('order_index', 'title')
    list_per_page = 30

    def get_urls(self):
        urls = super().get_urls()
        custom = [
            path('import-json/', self.admin_site.admin_view(self.admin_import_learn_json_view), name='learn_import_json'),
        ]
        return custom + urls

    def admin_import_learn_json_view(self, request):
        import json
        from .learn_importer import import_learn_json_data

        result_summary = None
        error_msg = None

        if request.method == 'POST':
            files = request.FILES.getlist('json_files')
            if not files:
                error_msg = "Please select one or more Learn Japanese topic JSON files or a 7-language translation bundle."
            else:
                totals = {
                    'files_processed': 0,
                    'topics_created': 0,
                    'topics_updated': 0,
                    'lessons_created': 0,
                    'words_created': 0,
                    'learn_words_updated': 0,
                    'vocab_updated': 0,
                    'kanji_updated': 0,
                }
                try:
                    for f in files:
                        payload = json.loads(f.read().decode('utf-8-sig'))
                        part = import_learn_json_data(payload)
                        totals['files_processed'] += 1
                        for k in totals:
                            if k != 'files_processed':
                                totals[k] += part.get(k, 0)
                    result_summary = totals
                    self.message_user(
                        request,
                        f"Processed {totals['files_processed']} file(s) cleanly!",
                        messages.SUCCESS,
                    )
                except Exception as exc:
                    error_msg = f"Import failed: {exc}"

        context = {
            **self.admin_site.each_context(request),
            'title': 'Upload Learn Japanese Topics / 7-Language Translations (JSON)',
            'opts': self.model._meta,
            'result_summary': result_summary,
            'error_msg': error_msg,
            'topic_count': LearnTopic.objects.count(),
            'lesson_count': LearnLesson.objects.count(),
            'word_count': LearnWord.objects.count(),
        }
        return render(request, 'admin/learn_json_import.html', context)


@admin.register(LearnLesson)
class LearnLessonAdmin(admin.ModelAdmin):
    list_display = ('id', 'topic', 'part_number', 'title', 'word_count')
    list_filter = ('topic',)
    search_fields = ('title', 'topic__title')
    ordering = ('topic', 'part_number')


@admin.register(LearnWord)
class LearnWordAdmin(admin.ModelAdmin):
    list_display = ('id', 'lesson', 'order_index', 'kanji', 'furigana', 'meaning_en')
    list_filter = ('lesson__topic',)
    search_fields = ('kanji', 'furigana', 'romaji', 'meaning_en')
    raw_id_fields = ('lesson',)
    list_per_page = 30


# ─── Daily Scheduled Live Exams Admin (JFT-Basic & JLPT) ──────────────
@admin.register(LiveExamSchedule)
class LiveExamScheduleAdmin(admin.ModelAdmin):
    list_display = (
        'exam_type',
        'title',
        'daily_start_time',
        'timezone_name',
        'duration_minutes',
        'questions_per_section',
        'jlpt_level',
        'reminder_minutes_before',
        'is_active',
    )
    list_editable = (
        'daily_start_time',
        'duration_minutes',
        'questions_per_section',
        'jlpt_level',
        'reminder_minutes_before',
        'is_active',
    )
    ordering = ('exam_type',)


@admin.register(LiveExamSession)
class LiveExamSessionAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'partner_school',
        'exam_type',
        'exam_date',
        'jlpt_level',
        'title',
        'live_status_badge',
        'starts_at',
        'ends_at',
        'custom_time_override',
        'results_announced',
        'registered_total',
        'completed_total',
        'preview_cbt_link',
    )
    list_filter = ('partner_school', 'exam_type', 'exam_date', 'results_announced')
    search_fields = ('title',)
    ordering = ('-exam_date', 'starts_at')
    readonly_fields = ('preview_cbt_link', 'draft_questions_preview', 'created_at')
    actions = ['regenerate_random_questions']

    def preview_cbt_link(self, obj):
        if not obj or not obj.id:
            return '-'
        from accounts.emails import get_frontend_base_url
        base = get_frontend_base_url()
        url = f"{base}/live-exam/{obj.id}?preview=1"
        return format_html(
            '<a href="{}" target="_blank" style="display:inline-block;background:#2F5E1E;color:#fff;padding:4px 10px;border-radius:6px;font-weight:700;font-size:11px;text-decoration:none;">Preview Live CBT UI</a>',
            url,
        )
    preview_cbt_link.short_description = 'CBT Interface Preview'

    def live_status_badge(self, obj):
        from django.utils import timezone as dj_tz
        now = dj_tz.now()
        if now < obj.starts_at:
            return format_html('<span style="color:#0284c7;font-weight:700;">DRAFT / UPCOMING</span>')
        if now < obj.ends_at:
            return format_html('<span style="color:#dc2626;font-weight:800;">LIVE NOW</span>')
        return format_html('<span style="color:#16a34a;font-weight:700;">ENDED</span>')
    live_status_badge.short_description = 'Status'

    def registered_total(self, obj):
        return obj.registrations.count()
    registered_total.short_description = 'Registered'

    def completed_total(self, obj):
        return obj.attempts.filter(is_completed=True).count()
    completed_total.short_description = 'Submitted'

    def draft_questions_preview(self, obj):
        """Shows Admin the exact randomized 4-section draft paper (with grouped passages) that will appear on the website."""
        from api.live_exam_views import _expand_session_section_ids
        sections = _expand_session_section_ids(obj)
        if not sections or not any(sections.values()):
            return format_html('<em>No questions generated yet.</em>')
        html_parts = []
        if obj.exam_type == LiveExamSchedule.ExamType.JFT:
            all_ids = [qid for ids in sections.values() for qid in ids]
            q_map = {
                q.id: q
                for q in Question.objects.filter(id__in=all_ids).select_related('group')
            }
            for sec_key, qids in sections.items():
                sec_qs = [q_map[qid] for qid in qids if qid in q_map]
                visited_groups = set()
                items_html = []
                step_count = 0
                for q in sec_qs:
                    if q.group_id:
                        if q.group_id in visited_groups:
                            continue
                        visited_groups.add(q.group_id)
                        step_count += 1
                        grp_qs = sorted(
                            [item for item in sec_qs if item.group_id == q.group_id],
                            key=lambda item: (item.order_index, item.id),
                        )
                        g_title = (q.group.title if q.group and q.group.title else f'Group #{q.group_id}')
                        sub_rows = ''.join(
                            f'<li><strong>#{gq.id}</strong>: {escape((gq.prompt or "")[:110])}</li>'
                            for gq in grp_qs
                        )
                        items_html.append(
                            f'<li style="margin:4px 0;padding:6px 8px;background:#eef6ec;border:1px solid #bbf7d0;border-radius:6px;">'
                            f'<div style="font-weight:700;color:#166534;margin-bottom:2px;">📦 Grouped Screen: {escape(g_title)} ({len(grp_qs)} sub-questions)</div>'
                            f'<ul style="margin:0;padding-left:18px;">{sub_rows}</ul></li>'
                        )
                    else:
                        step_count += 1
                        items_html.append(
                            f'<li><strong>#{q.id}</strong>: {escape((q.prompt or "")[:110])}</li>'
                        )
                html_parts.append(
                    f'<div style="margin-bottom:12px;">'
                    f'<div style="font-weight:800;color:#2F5E1E;margin-bottom:4px;">Section: {escape(sec_key)} ({len(sec_qs)} Qs · {step_count} CBT screens)</div>'
                    f'<ol style="margin:0;padding-left:20px;font-size:12px;line-height:1.5;">{"".join(items_html)}</ol></div>'
                )
        else:
            all_ids = [qid for ids in sections.values() for qid in ids]
            q_map = {
                q.id: q
                for q in JLPTQuestion.objects.filter(id__in=all_ids).select_related('passage')
            }
            for sec_key, qids in sections.items():
                sec_qs = [q_map[qid] for qid in qids if qid in q_map]
                visited_passages = set()
                items_html = []
                step_count = 0
                for q in sec_qs:
                    if q.passage_id:
                        if q.passage_id in visited_passages:
                            continue
                        visited_passages.add(q.passage_id)
                        step_count += 1
                        p_qs = sorted(
                            [item for item in sec_qs if item.passage_id == q.passage_id],
                            key=lambda item: (item.order_index, item.id),
                        )
                        p_label = f'Passage #{q.passage.order_index}' if q.passage else f'Passage #{q.passage_id}'
                        sub_rows = ''.join(
                            f'<li><strong>#{pq.id}</strong>: {escape((pq.question or "")[:110])}</li>'
                            for pq in p_qs
                        )
                        items_html.append(
                            f'<li style="margin:4px 0;padding:6px 8px;background:#eef6ec;border:1px solid #bbf7d0;border-radius:6px;">'
                            f'<div style="font-weight:700;color:#166534;margin-bottom:2px;">📦 Grouped Screen: {escape(p_label)} ({len(p_qs)} sub-questions)</div>'
                            f'<ul style="margin:0;padding-left:18px;">{sub_rows}</ul></li>'
                        )
                    else:
                        step_count += 1
                        items_html.append(
                            f'<li><strong>#{q.id}</strong>: {escape((q.question or "")[:110])}</li>'
                        )
                html_parts.append(
                    f'<div style="margin-bottom:12px;">'
                    f'<div style="font-weight:800;color:#2F5E1E;margin-bottom:4px;">Section: {escape(sec_key)} ({len(sec_qs)} Qs · {step_count} CBT screens)</div>'
                    f'<ol style="margin:0;padding-left:20px;font-size:12px;line-height:1.5;">{"".join(items_html)}</ol></div>'
                )
        return mark_safe(
            '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:14px;max-height:420px;overflow-y:auto;">'
            + ''.join(html_parts)
            + '</div>'
        )
    draft_questions_preview.short_description = 'Draft Exam Preview (4-Section Randomized Questions Shown on Website)'

    @admin.action(description='Regenerate fresh random 4-section questions for selected upcoming session(s)')
    def regenerate_random_questions(self, request, queryset):
        import time as _t
        from api.live_exam_views import _build_random_question_payload
        updated = 0
        for sess in queryset:
            if sess.attempts.exists():
                continue
            # Use a fresh salt via exam_date + current timestamp in jlpt_level/seed
            sess.question_payload = _build_random_question_payload(
                sess.schedule,
                sess.exam_date,
                sess.jlpt_level,
                salt=str(int(_t.time())),
            )
            sess.save(update_fields=['question_payload'])
            updated += 1
        self.message_user(request, f'Regenerated fresh randomized 4-section questions for {updated} session(s).', messages.SUCCESS)


@admin.register(LiveExamAnnouncement)
class LiveExamAnnouncementAdmin(admin.ModelAdmin):
    list_display = ('id', 'kind', 'title', 'week_key', 'session', 'created_at')
    list_filter = ('kind', 'created_at')
    search_fields = ('title', 'message')
    ordering = ('-created_at',)


@admin.register(LiveExamRegistration)
class LiveExamRegistrationAdmin(admin.ModelAdmin):
    list_display = ('id', 'session', 'user', 'registered_at', 'registration_notified', 'reminder_10min_sent')
    list_filter = ('session__exam_type', 'reminder_10min_sent')
    raw_id_fields = ('session', 'user')


@admin.register(LiveExamAttempt)
class LiveExamAttemptAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'session',
        'user',
        'scaled_score',
        'max_score',
        'passed',
        'is_late_entry',
        'late_by_seconds',
        'is_completed',
        'submitted_at',
    )
    list_filter = ('session__exam_type', 'passed', 'is_late_entry', 'is_completed')
    raw_id_fields = ('session', 'user')


@admin.register(LiveExamNotification)
class LiveExamNotificationAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'kind', 'title', 'is_read', 'created_at')
    list_filter = ('kind', 'is_read')
    raw_id_fields = ('user', 'session')


# ─── Admin site branding ──────────────────────────────────────────────
admin.site.site_header = 'Gakkou No Shiken — Admin'
admin.site.site_title = 'Gakkou No Shiken Admin'
admin.site.index_title = 'Dashboard'


