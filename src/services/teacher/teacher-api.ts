import { apiRequest, buildQuery, type QueryParams } from "../api";

const PORTAL_PREFIX = "/api/teachers/teacher-portal";

function resolveQuery(params?: string | QueryParams): string {
  return typeof params === "string" ? params : buildQuery(params);
}

function encodeSegment(value?: string | null): string {
  const clean = (value ?? "").trim();
  return encodeURIComponent(clean);
}

export type TeacherLeaveRecord = {
  id: number;
  school: number;
  teacher: string;
  teacher_name?: string;
  reg_no?: string;
  grade?: string;
  leave_type: string;
  reason: string;
  start_date: string;
  end_date: string;
  duration: number;
  status: "Pending" | "Approved" | "Rejected" | "Cancelled";
  applied_on: string;
  admin_note?: string;
  reviewed_by?: string;
  reviewed_on?: string | null;
};

export const teachersApi = {
  // Dashboard, Account & Roles
  getDashboard: (params?: QueryParams) =>
    apiRequest<Record<string, any>>(
      `${PORTAL_PREFIX}/dashboard/${resolveQuery(params)}`
    ),
  getAccount: () =>
    apiRequest<{ teacher: Record<string, any> }>(`${PORTAL_PREFIX}/account/`),
  updateAccount: (payload: Record<string, any>) =>
    apiRequest<{ teacher: Record<string, any> }>(`${PORTAL_PREFIX}/account/`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  // Corrected path matching teachers/urls.py -> path('teachers/roles/', ...)
  getRoles: () => apiRequest<any>("/api/teachers/teachers/roles/"),
  getLearningAreas: () => apiRequest<any>("/api/teachers/teachers/learning-areas/"),

  // Teacher Leave (teachers/urls.py -> path('teachers/leave/', ...))
  getLeaves: (params?: QueryParams) =>
    apiRequest<TeacherLeaveRecord[]>(
      `/api/teachers/teachers/leave/${resolveQuery(params)}`
    ),
  applyLeave: (payload: {
    leave_type: string;
    reason: string;
    start_date: string;
    end_date: string;
  }) =>
    apiRequest<TeacherLeaveRecord>("/api/teachers/teachers/leave/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  cancelLeave: (leaveId: number) =>
    apiRequest<{ message: string }>(`/api/teachers/teachers/leave/${leaveId}/`, {
      method: "PUT",
      body: JSON.stringify({ status: "Cancelled" }),
    }),

  // Attendance (GET + POST bulk)
  getAttendance: (params?: string | QueryParams) =>
    apiRequest<any>(`${PORTAL_PREFIX}/attendance/${resolveQuery(params)}`),
  saveAttendance: (payload: {
    grade: string;
    stream: string;
    term_select: string;
    date_of_attendance?: string;
    statuses: Record<string, "Present" | "Absent">;
  }) =>
    apiRequest<{ detail: string }>(`${PORTAL_PREFIX}/attendance/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Strands & Curriculum
  getStrands: (params?: string | QueryParams) =>
    apiRequest<any>(`${PORTAL_PREFIX}/strands/${resolveQuery(params)}`),
  createStrand: (payload: Record<string, any>) =>
    apiRequest<any>(`${PORTAL_PREFIX}/strands/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateStrand: (pk: number | string, payload: Record<string, any>) =>
    apiRequest<any>(`${PORTAL_PREFIX}/strands/${pk}/`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteStrand: (pk: number | string) =>
    apiRequest<any>(`${PORTAL_PREFIX}/strands/${pk}/`, {
      method: "DELETE",
    }),
  bulkCreateStrands: (payload: Record<string, any>) =>
    apiRequest<any>(`${PORTAL_PREFIX}/strands/bulk-create/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  extractStrandRubric: (formData: FormData) =>
    apiRequest<any>(`${PORTAL_PREFIX}/strands/extract-rubric/`, {
      method: "POST",
      body: formData,
    }),

  // Sub-Strands & Scores
  getSubStrands: (
    strandId: number | string,
    grade: string,
    stream: string,
    params?: string | QueryParams
  ) =>
    apiRequest<any>(
      `${PORTAL_PREFIX}/strands/${strandId}/sub-strands/${encodeSegment(
        grade
      )}/${encodeSegment(stream)}/${resolveQuery(params)}`
    ),
  createSubStrand: (
    strandId: number | string,
    grade: string,
    stream: string,
    payload: { name: string; description?: string }
  ) =>
    apiRequest<any>(
      `${PORTAL_PREFIX}/strands/${strandId}/sub-strands/${encodeSegment(
        grade
      )}/${encodeSegment(stream)}/`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
  updateSubStrand: (
    subStrandId: number | string,
    payload: { name: string; description?: string }
  ) =>
    apiRequest<any>(`${PORTAL_PREFIX}/sub-strands/${subStrandId}/`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteSubStrand: (subStrandId: number | string) =>
    apiRequest<any>(`${PORTAL_PREFIX}/sub-strands/${subStrandId}/`, {
      method: "DELETE",
    }),
  getSubStrandScores: (
    subStrandId: number | string,
    grade: string,
    stream: string,
    params?: string | QueryParams
  ) =>
    apiRequest<any>(
      `${PORTAL_PREFIX}/sub-strands/${subStrandId}/scores/${encodeSegment(
        grade
      )}/${encodeSegment(stream)}/${resolveQuery(params)}`
    ),
  saveSubStrandScores: (
    subStrandId: number | string,
    grade: string,
    stream: string,
    payload: {
      term: string;
      assessment_date?: string;
      out_of?: number;
      assessement_type?: string;
      scores: Record<string, number | string>;
      raw_marks?: Record<string, number | string>;
      remarks?: Record<string, string>;
      levels?: Record<string, number>;
    }
  ) =>
    apiRequest<any>(
      `${PORTAL_PREFIX}/sub-strands/${subStrandId}/scores/${encodeSegment(
        grade
      )}/${encodeSegment(stream)}/`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  // Teaching Progress
  getTeachingProgress: (params?: string | QueryParams) =>
    apiRequest<any>(`${PORTAL_PREFIX}/teaching-progress/${resolveQuery(params)}`),
  createTeachingProgress: (payload: Record<string, any>) =>
    apiRequest<any>(`${PORTAL_PREFIX}/teaching-progress/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateTeachingProgress: (pk: number | string, payload: Record<string, any>) =>
    apiRequest<any>(`${PORTAL_PREFIX}/teaching-progress/${pk}/`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteTeachingProgress: (pk: number | string) =>
    apiRequest<any>(`${PORTAL_PREFIX}/teaching-progress/${pk}/`, {
      method: "DELETE",
    }),

  // Assessments, Competencies, Marks & Reports
  getCompetencies: (params?: string | QueryParams) =>
    apiRequest<any>(
      `${PORTAL_PREFIX}/learner-competencies/${resolveQuery(params)}`
    ),
  saveCompetencies: (payload: Record<string, any>) =>
    apiRequest<any>(`${PORTAL_PREFIX}/learner-competencies/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getAssessmentLearningAreas: (params?: string | QueryParams) =>
    apiRequest<any>(
      `${PORTAL_PREFIX}/assessment-learning-areas/${resolveQuery(params)}`
    ),
  getLearningAreaMarks: (params?: string | QueryParams) =>
    apiRequest<any>(
      `${PORTAL_PREFIX}/learning-area-marks/${resolveQuery(params)}`
    ),
  saveLearningAreaMarks: (payload: {
    grade: string;
    stream: string;
    learning_area_id: number | string;
    term: string;
    exam_type: string;
    year: number | string;
    assessment_date?: string;
    marks: Record<string, { marks: number | string; remark?: string }>;
  }) =>
    apiRequest<any>(`${PORTAL_PREFIX}/learning-area-marks/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getLearnerPortfolio: (params?: string | QueryParams) =>
    apiRequest<any>(
      `${PORTAL_PREFIX}/learner-portfolio/${resolveQuery(params)}`
    ),
  uploadLearnerPortfolio: (formData: FormData) =>
    apiRequest<any>(`${PORTAL_PREFIX}/learner-portfolio/`, {
      method: "POST",
      body: formData,
    }),
  getReportComments: (params?: string | QueryParams) =>
    apiRequest<any>(
      `${PORTAL_PREFIX}/report-comments/${resolveQuery(params)}`
    ),
  saveReportComment: (payload: {
    student_id: string;
    term: string;
    year?: number | string;
    class_teacher_comment?: string;
    headteacher_comment?: string;
  }) =>
    apiRequest<any>(`${PORTAL_PREFIX}/report-comments/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Resources
  getResources: (params?: string | QueryParams) =>
    apiRequest<any>(`${PORTAL_PREFIX}/resources/${resolveQuery(params)}`),
  createResource: (payload: Record<string, any>) =>
    apiRequest<any>(`${PORTAL_PREFIX}/resources/`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateResourceProgress: (pk: number | string) =>
    apiRequest<any>(`${PORTAL_PREFIX}/resources/${pk}/progress/`),
};
