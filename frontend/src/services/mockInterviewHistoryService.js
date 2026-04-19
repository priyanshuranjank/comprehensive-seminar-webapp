import axiosInstance from "../utils/axiosInstance";
import { API_PATHS } from "../utils/apiPaths";

export async function saveMockInterviewAttempt(payload) {
  const res = await axiosInstance.post(API_PATHS.MOCK_INTERVIEW_HISTORY.CREATE, payload);
  return res.data;
}

export async function fetchMockInterviewHistory({ page = 1, limit = 25 } = {}) {
  const res = await axiosInstance.get(API_PATHS.MOCK_INTERVIEW_HISTORY.GET_ALL, {
    params: { page, limit },
  });
  return res.data;
}

export async function fetchMockInterviewAttemptById(id) {
  const res = await axiosInstance.get(API_PATHS.MOCK_INTERVIEW_HISTORY.GET_ONE(id));
  return res.data;
}

export async function deleteMockInterviewAttempt(id) {
  const res = await axiosInstance.delete(API_PATHS.MOCK_INTERVIEW_HISTORY.DELETE(id));
  return res.data;
}

