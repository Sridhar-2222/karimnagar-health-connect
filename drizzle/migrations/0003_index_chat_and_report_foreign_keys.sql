CREATE INDEX chat_messages_sender_idx ON public.chat_messages (sender_id, created_at DESC);
CREATE INDEX reports_application_idx ON public.reports (application_id) WHERE application_id IS NOT NULL;
CREATE INDEX reports_message_idx ON public.reports (message_id) WHERE message_id IS NOT NULL;
CREATE INDEX reports_reporter_idx ON public.reports (reporter_id, created_at DESC);
CREATE INDEX reports_urgent_assignment_idx ON public.reports (urgent_assignment_id) WHERE urgent_assignment_id IS NOT NULL;
CREATE INDEX shift_ratings_rater_idx ON public.shift_ratings (rater_id, created_at DESC);