import { apiRequest, buildQuery } from "../api";

const PORTAL_PREFIX = "/api/students/parent-portal";

export type ParentChildInfo = {
  registration_no: string;
  assessment_number?: string | null;
  first_name: string;
  surname: string;
  grade: string;
  stream: string;
  profile_image?: string | null;
  class_teacher?: string | null;
  class_teacher_name?: string | null;
};

export type ParentDashboardPayload = {
  school_name: string;
  parent_name: string;
  children: ParentChildInfo[];
  selected_child: ParentChildInfo;
  stats: {
    attendance_rate: number;
    fee_balance: number;
    pending_leaves: number;
  };
};

export type ParentFeeRecord = {
  id: number;
  registration_no: string;
  mode_of_payment: string | null;
  transaction_code: string | null;
  amount: string | number;
  date_of_payment: string | null;
  term: string | null;
  year: number | null;
  status: string;
};

export type ParentFeesPayload = {
  confirmed: ParentFeeRecord[];
  pending: ParentFeeRecord[];
  expected_fee: number | string;
  summary: { total_paid: number | string };
};

export type ParentAttendanceRecord = {
  id: number;
  registration_no: string;
  date_of_attendance: string;
  status: string;
  term: string;
  year: number;
  time: string;
};

export type ParentLeaveRecord = {
  id: number;
  startDate: string | null;
  endDate: string | null;
  reason: string | null;
  otherReason: string | null;
  status: string;
};

export type ParentAcademicsPayload = {
  student: string;
  term: string;
  class_teacher_comment: string;
  headteacher_comment: string;
  performance: Array<{
    subject: string;
    score: number;
    rating: string;
    remark: string;
  }>;
};

export type ParentTransportPayload = {
  school_name: string;
  selected_child: ParentChildInfo;
  children: ParentChildInfo[];
  transport: {
    id: number;
    route_id: number;
    route_name: string;
    route_code: string;
    stop_id: number;
    stop_name: string;
    morning_pickup_time: string | null;
    evening_dropoff_time: string | null;
    trip_type: string;
    term: string;
    year: number;
    agreed_fee: string;
    is_active: boolean;
    assigned_date: string;
    vehicle: {
      registration_number: string | null;
      vehicle_type: string | null;
      driver_name: string | null;
      driver_phone: string | null;
      attendant_name: string | null;
      attendant_phone: string | null;
    } | null;
  } | null;
  boarding_logs: Array<{
    id: number;
    date: string;
    session: string;
    route_id: number;
    route_name: string;
    status: string;
    remarks: string | null;
    logged_at: string;
  }>;
};

export const parentApi = {
  getDashboard: (studentId?: string) =>
    apiRequest<ParentDashboardPayload>(
      `${PORTAL_PREFIX}/dashboard/${buildQuery({ student_id: studentId })}`
    ),
  getFees: (studentId?: string) =>
    apiRequest<ParentFeesPayload>(
      `${PORTAL_PREFIX}/fees/${buildQuery({ student_id: studentId })}`
    ),
  reportPayment: (
    studentId: string,
    payload: {
      mode_of_payment: string;
      transaction_code: string;
      amount: string | number;
      date_of_payment: string;
      term: string;
    }
  ) =>
    apiRequest<ParentFeeRecord>(
      `${PORTAL_PREFIX}/fees/${buildQuery({ student_id: studentId })}`,
      { method: "POST", body: JSON.stringify(payload) }
    ),
  initiateMpesa: (
    studentId: string,
    payload: { phone: string; amount: string | number; term: string }
  ) =>
    apiRequest<{ message: string; checkout_id: string; status: string }>(
      `${PORTAL_PREFIX}/fees/mpesa/${buildQuery({ student_id: studentId })}`,
      { method: "POST", body: JSON.stringify(payload) }
    ),
  checkMpesaStatus: (studentId: string, checkoutId: string) =>
    apiRequest<{ status: string; amount: string | number; transaction_code: string | null }>(
      `${PORTAL_PREFIX}/fees/mpesa/${buildQuery({
        student_id: studentId,
        checkout_id: checkoutId,
      })}`
    ),
  getAttendance: (studentId?: string) =>
    apiRequest<ParentAttendanceRecord[]>(
      `${PORTAL_PREFIX}/attendance/${buildQuery({ student_id: studentId })}`
    ),
  getAcademics: (params: {
    student_id?: string;
    term: string;
    year: string | number;
    system?: "CBA" | "Summative";
  }) =>
    apiRequest<ParentAcademicsPayload>(
      `${PORTAL_PREFIX}/academics/${buildQuery(params)}`
    ),
  getLeaves: (studentId?: string) =>
    apiRequest<ParentLeaveRecord[]>(
      `${PORTAL_PREFIX}/leave/${buildQuery({ student_id: studentId })}`
    ),
  applyLeave: (
    studentId: string,
    payload: {
      reason: string;
      other_reason?: string;
      date_of_leave: string;
      return_date?: string;
      term: string;
    }
  ) =>
    apiRequest<ParentLeaveRecord>(
      `${PORTAL_PREFIX}/leave/${buildQuery({ student_id: studentId })}`,
      { method: "POST", body: JSON.stringify(payload) }
    ),
  getTransport: (studentId?: string) =>
    apiRequest<ParentTransportPayload>(
      `${PORTAL_PREFIX}/transport/${buildQuery({ student_id: studentId })}`
    ),
};
