import { apiRequest, buildQuery, type QueryParams } from "./api";

export type AnnouncementItem = {
  id: number;
  title: string;
  content: string;
  target_audience: string;
  created_at: string;
  school?: number;
  created_by?: number | null;
};

export type ReviewItem = {
  id: number;
  full_name: string;
  user_type: string;
  location: string;
  content: string;
  rating: number;
  is_approved: boolean;
  created_at: string;
  created_by?: number | null;
};

export type TimetableSlot = {
  id: number;
  grade: string;
  slot_number: number;
  label: string;
  slot_type: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
};

export type TimetableEntry = {
  id: number;
  slot: number;
  slot_label?: string;
  day_of_week: string;
  grade: string;
  stream: string;
  term: string;
  year: number;
  learning_area?: number;
  learning_area_name?: string;
  teacher?: string;
  teacher_name?: string;
  is_published?: boolean;
};

export type TimetablePayload = {
  slots: TimetableSlot[];
  entries: TimetableEntry[];
  teacher_registration_no?: string;
  teacher_name?: string;
  student_name?: string;
  registration_no?: string;
  grade?: string;
  stream?: string;
  term?: string;
  year?: number;
};

export type AssessmentChoice = {
  id: number;
  choice_text: string;
  order: number;
  is_correct?: boolean;
};

export type AssessmentQuestion = {
  id: number;
  question_text: string;
  question_type: "mcq" | "true_false" | "short_answer";
  marks: string | number;
  order: number;
  sample_answer?: string;
  choices: AssessmentChoice[];
};

export type OnlineAssessmentAttempt = {
  id: number;
  assessment?: number;
  assessment_title?: string;
  student_name?: string;
  admission_number?: string;
  attempt_number: number;
  status: "in_progress" | "submitted" | "graded";
  started_at: string;
  submitted_at?: string | null;
  auto_score?: string | number | null;
  manual_score?: string | number | null;
  final_score?: string | number | null;
  total_marks?: string | number | null;
  teacher_feedback?: string;
  answers?: Array<{
    id: number;
    question: number;
    question_text: string;
    question_type: string;
    max_marks: string | number;
    selected_choice?: number | null;
    text_answer?: string;
    marks_awarded: string | number;
    is_correct?: boolean | null;
  }>;
};

export type OnlineAssessment = {
  id: number;
  learning_area: number;
  learning_area_name: string;
  assessment_type: "cat" | "assignment";
  title: string;
  instructions: string;
  grade: string;
  stream: string;
  term: string;
  year: number;
  duration_minutes: number;
  total_marks: string | number;
  available_from?: string | null;
  due_at?: string | null;
  max_attempts: number;
  shuffle_questions: boolean;
  is_published: boolean;
  question_count?: number;
  attempt_count?: number;
  questions: AssessmentQuestion[];
  my_attempts?: OnlineAssessmentAttempt[];
};

export type AiIdentity = {
  role?: string;
  display_name?: string;
  school_name?: string;
  starter_prompts?: string[];
};

export type AiSession = {
  id: string;
  title: string;
  is_pinned: boolean;
  updated_at?: string;
};

export type AiMessage = {
  id?: number | string;
  role: "user" | "assistant";
  content: string;
  context_sources?: string[];
  created_at?: string;
};

export const sharedApi = {
  // Password reset (unauthenticated)
  requestPasswordReset: (email: string) =>
    apiRequest<{ message: string }>("/api/students/auth/password-reset/", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ email: email.trim() }),
    }),

  // Password change (works for all authenticated roles)
  changePassword: (payload: {
    old_password: string;
    new_password: string;
    confirm_password: string;
  }) =>
    apiRequest<{ message: string }>("/api/students/auth/change-password/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Announcements
  getAnnouncements: () =>
    apiRequest<AnnouncementItem[]>("/api/school/announcements/"),

  // Reviews
  getReviews: () => apiRequest<ReviewItem[]>("/api/school/reviews/"),
  createReview: (payload: {
    location: string;
    content: string;
    rating: number;
  }) =>
    apiRequest<ReviewItem>("/api/school/reviews/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteReview: (id: number) =>
    apiRequest<null>(`/api/school/reviews/${id}/`, {
      method: "DELETE",
    }),

  // Timetables
  getTeacherTimetable: (params?: QueryParams) =>
    apiRequest<TimetablePayload>(
      `/api/timetable/entries/my-timetable/${buildQuery(params)}`
    ),
  getStudentTimetable: (params?: QueryParams) =>
    apiRequest<TimetablePayload>(
      `/api/timetable/entries/student-timetable/${buildQuery(params)}`
    ),

  // Online Assessments (CATs & Assignments)
  getAssessments: (params?: QueryParams) =>
    apiRequest<OnlineAssessment[]>(`/api/teachers/assessments/${buildQuery(params)}`),
  createAssessment: (payload: Record<string, unknown>) =>
    apiRequest<OnlineAssessment>("/api/teachers/assessments/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateAssessment: (id: number, payload: Record<string, unknown>) =>
    apiRequest<OnlineAssessment>(`/api/teachers/assessments/${id}/`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteAssessment: (id: number) =>
    apiRequest<null>(`/api/teachers/assessments/${id}/`, {
      method: "DELETE",
    }),
  addAssessmentQuestion: (assessmentId: number, payload: Record<string, unknown>) =>
    apiRequest<{ question: AssessmentQuestion; total_marks: string }>(
      `/api/teachers/assessments/${assessmentId}/add-question/`,
      { method: "POST", body: JSON.stringify(payload) }
    ),
  getAssessmentAttempts: (assessmentId: number) =>
    apiRequest<OnlineAssessmentAttempt[]>(
      `/api/teachers/assessments/${assessmentId}/attempts/`
    ),
  gradeAttempt: (
    attemptId: number,
    payload: { manual_score?: string | number; teacher_feedback?: string }
  ) =>
    apiRequest<OnlineAssessmentAttempt>(`/api/teachers/attempts/${attemptId}/grade/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  startAssessmentAttempt: (assessmentId: number) =>
    apiRequest<OnlineAssessmentAttempt>(
      `/api/teachers/assessments/${assessmentId}/start-attempt/`,
      { method: "POST" }
    ),
  submitAssessmentAttempt: (
    assessmentId: number,
    payload: {
      attempt_id?: number;
      answers: Array<{
        question_id: number;
        selected_choice_id?: number | null;
        text_answer?: string;
      }>;
    }
  ) =>
    apiRequest<OnlineAssessmentAttempt>(
      `/api/teachers/assessments/${assessmentId}/submit-attempt/`,
      { method: "POST", body: JSON.stringify(payload) }
    ),

  // ShuleBase AI Assistant
  getAiMe: () => apiRequest<AiIdentity>("/api/ai/me/"),
  getAiSessions: () => apiRequest<AiSession[]>("/api/ai/sessions/"),
  getAiSessionDetail: (sessionId: string) =>
    apiRequest<{ id: string; title: string; is_pinned: boolean; messages: AiMessage[] }>(
      `/api/ai/sessions/${sessionId}/`
    ),
  deleteAiSession: (sessionId: string) =>
    apiRequest<null>(`/api/ai/sessions/${sessionId}/`, { method: "DELETE" }),
  sendAiMessage: (payload: { message: string; session_id?: string | null }) =>
    apiRequest<{
      session_id: string;
      title: string;
      user_message: string;
      assistant_message: string;
      context_sources?: string[];
    }>("/api/ai/chat/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
