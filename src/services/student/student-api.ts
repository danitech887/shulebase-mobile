import { apiRequest, buildQuery, type QueryParams } from "../api";

const PORTAL_PREFIX = "/api/students/student-portal";

export type StudentDashboardPayload = {
  summary: {
    fees: { expected: number | string; paid: number | string; balance: number | string };
    attendance: { percentage: number; present: number; absent: number };
    leaves: { total: number; approved: number; pending: number };
  };
  student_name: string;
  profile_image: string | null;
  class_teacher: string;
  term_choices: string[];
  current_year: number;
};

export type StudentFeesPayload = {
  expected_fee: number | string;
  total_paid: number | string;
  balance: number | string;
  history: Array<{ id: number; amount: number | string; date: string; term: string }>;
};

export type StudentAttendancePayload = {
  records: Array<{ date: string; status: string }>;
  stats: { present: number; absent: number; percentage: number };
  class_teacher: string;
};

export type StudentAcademicsPayload = {
  overall_mean_score: number;
  overall_mean_level: number;
  overall_rating: string;
  overall_remark: string;
  class_teacher_comment: string;
  headteacher_comment: string;
  subjects: Array<{
    subject: string;
    score: number | null;
    level: number | null;
    rating: string;
    grade?: string;
    teacher: string;
  }>;
  competencies: Array<{
    competency: string;
    level: number;
    rating: string;
    comment: string | null;
  }>;
  resources: Array<{
    id: number;
    title: string;
    type: string;
    url_or_file: string;
  }>;
  year_choices: number[];
};

export type StudentLeavePayload = {
  history: Array<{
    id: number;
    date: string;
    status: string;
    reason: string | null;
  }>;
  stats: { approved: number; pending: number; rejected: number };
};

export type StudentResourceItem = {
  id: number;
  title: string;
  subject: string;
  type: string;
  url_or_file: string;
  thumbnail: string | null;
  progress: { progress: number; completed: boolean };
};

export type StudentStrandItem = {
  id: number;
  name: string;
  description: string | null;
  sub_strands: Array<{
    id: number;
    name: string;
    description: string | null;
    score: number | null;
    level: number | null;
    remark: string | null;
  }>;
};

export const studentApi = {
  getDashboard: (params?: QueryParams) =>
    apiRequest<StudentDashboardPayload>(
      `${PORTAL_PREFIX}/dashboard/${buildQuery(params)}`
    ),
  getFees: (params?: QueryParams) =>
    apiRequest<StudentFeesPayload>(`${PORTAL_PREFIX}/fees/${buildQuery(params)}`),
  getAttendance: (params?: QueryParams) =>
    apiRequest<StudentAttendancePayload>(
      `${PORTAL_PREFIX}/attendance/${buildQuery(params)}`
    ),
  getAcademics: (params?: QueryParams) =>
    apiRequest<StudentAcademicsPayload>(
      `${PORTAL_PREFIX}/academics/${buildQuery(params)}`
    ),
  getSubjectStrands: (params: { subject: string; term: string; year: string | number }) =>
    apiRequest<{ subject: string; term: string; year: string; strands: StudentStrandItem[] }>(
      `${PORTAL_PREFIX}/strands/${buildQuery(params)}`
    ),
  getSubjectCompetencies: (params: {
    subject?: string;
    term: string;
    year: string | number;
  }) =>
    apiRequest<{
      subject: string;
      term: string;
      year: string;
      competencies: Array<{
        id: number;
        competency: string;
        level: number;
        rating: string;
        comment: string | null;
        subject: string;
      }>;
    }>(`${PORTAL_PREFIX}/academics/competencies/${buildQuery(params)}`),
  getLeaves: (params?: QueryParams) =>
    apiRequest<StudentLeavePayload>(`${PORTAL_PREFIX}/leave/${buildQuery(params)}`),
  applyLeave: (payload: { date_of_leave: string; reason: string }) =>
    apiRequest<{ detail: string }>(`${PORTAL_PREFIX}/leave/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getResources: (params?: QueryParams) =>
    apiRequest<StudentResourceItem[]>(
      `${PORTAL_PREFIX}/resources/${buildQuery(params)}`
    ),
  updateResourceProgress: (resourceId: number, progress: number) =>
    apiRequest<{ detail: string; progress: number; completed: boolean }>(
      `${PORTAL_PREFIX}/resources/`,
      {
        method: "POST",
        body: JSON.stringify({ resource_id: resourceId, progress }),
      }
    ),
  getNote: (resourceId: number) =>
    apiRequest<{ content: string; updated_at?: string }>(
      `${PORTAL_PREFIX}/resources/${resourceId}/note/`
    ),
  saveNote: (resourceId: number, noteContent: string) =>
    apiRequest<{ detail: string; updated_at: string }>(
      `${PORTAL_PREFIX}/resources/${resourceId}/note/`,
      {
        method: "POST",
        body: JSON.stringify({ note_content: noteContent }),
      }
    ),
};
