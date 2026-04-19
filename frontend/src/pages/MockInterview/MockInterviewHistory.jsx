import React, { useCallback, useEffect, useMemo, useState } from "react";
import moment from "moment";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";

import DashboardLayout from "../../components/Layouts/DashboardLayout";
import {
  deleteMockInterviewAttempt,
  fetchMockInterviewAttemptById,
  fetchMockInterviewHistory,
} from "../../services/mockInterviewHistoryService";

const ScorePill = ({ label, value }) => {
  const display = typeof value === "number" ? `${value}/10` : "—";
  return (
    <div className="flex items-center justify-between gap-3 bg-white border border-amber-100 rounded-lg px-3 py-2">
      <span className="text-xs font-semibold text-gray-700">{label}</span>
      <span className="text-sm font-bold text-amber-700">{display}</span>
    </div>
  );
};

const MockInterviewHistory = () => {
  const [loading, setLoading] = useState(true);
  const [attempts, setAttempts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });

  const [selectedId, setSelectedId] = useState(null);
  const [selectedAttempt, setSelectedAttempt] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [compareIds, setCompareIds] = useState([]);

  const compareAttempts = useMemo(() => {
    const byId = new Map(attempts.map((a) => [String(a._id), a]));
    return compareIds.map((id) => byId.get(String(id))).filter(Boolean);
  }, [attempts, compareIds]);

  const loadHistory = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const data = await fetchMockInterviewHistory({ page, limit: pagination.limit });
      if (data?.success) {
        setAttempts(Array.isArray(data.attempts) ? data.attempts : []);
        setPagination(data.pagination || { page: 1, limit: 25, total: 0, totalPages: 1 });
      } else {
        toast.error("Failed to load history");
      }
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to load history");
    } finally {
      setLoading(false);
    }
  }, [pagination.limit]);

  const loadDetails = useCallback(async (id) => {
    if (!id) return;
    setDetailsLoading(true);
    try {
      const data = await fetchMockInterviewAttemptById(id);
      if (data?.success) {
        setSelectedAttempt(data.attempt);
      } else {
        toast.error("Failed to load attempt details");
      }
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to load attempt details");
    } finally {
      setDetailsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory(1);
  }, [loadHistory]);

  useEffect(() => {
    if (selectedId) loadDetails(selectedId);
  }, [selectedId, loadDetails]);

  const toggleCompare = (id) => {
    setCompareIds((prev) => {
      const exists = prev.includes(id);
      if (exists) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id]; // keep max 2, drop oldest selection
      return [...prev, id];
    });
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this attempt from history?")) return;
    try {
      const data = await deleteMockInterviewAttempt(id);
      if (data?.success) {
        toast.success("Deleted");
        setAttempts((prev) => prev.filter((a) => String(a._id) !== String(id)));
        setCompareIds((prev) => prev.filter((x) => String(x) !== String(id)));
        if (String(selectedId) === String(id)) {
          setSelectedId(null);
          setSelectedAttempt(null);
        }
      } else {
        toast.error("Failed to delete");
      }
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to delete");
    }
  };

  const renderComparison = () => {
    if (compareAttempts.length !== 2) return null;
    const [a, b] = compareAttempts;

    const diff = (x, y) =>
      typeof x === "number" && typeof y === "number" ? Math.round((y - x) * 10) / 10 : null;

    return (
      <div className="bg-[#FFFEF8] border border-amber-100 rounded-xl p-5 shadow-sm">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Compare (2 attempts)</h2>
            <p className="text-sm text-gray-600">
              Differences are shown as <span className="font-semibold">B − A</span>.
            </p>
          </div>
          <button
            onClick={() => setCompareIds([])}
            className="text-sm font-semibold text-amber-700 hover:underline"
          >
            Clear compare
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          <div className="bg-white border border-gray-200 rounded-xl p-4">
            <p className="text-xs font-semibold text-gray-500">Attempt A</p>
            <p className="text-sm font-bold text-gray-900 mt-1">{a.jobRole}</p>
            <p className="text-xs text-gray-600">{moment(a.createdAt).format("MMM D, YYYY • h:mm A")}</p>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <ScorePill label="Overall" value={a.scores?.overall} />
              <ScorePill label="Tech" value={a.scores?.technical} />
              <ScorePill label="Comm" value={a.scores?.communication} />
              <ScorePill label="PS" value={a.scores?.problemSolving} />
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-4">
            <p className="text-xs font-semibold text-gray-500">Attempt B</p>
            <p className="text-sm font-bold text-gray-900 mt-1">{b.jobRole}</p>
            <p className="text-xs text-gray-600">{moment(b.createdAt).format("MMM D, YYYY • h:mm A")}</p>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <ScorePill label="Overall" value={b.scores?.overall} />
              <ScorePill label="Tech" value={b.scores?.technical} />
              <ScorePill label="Comm" value={b.scores?.communication} />
              <ScorePill label="PS" value={b.scores?.problemSolving} />
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl p-4">
            <p className="text-xs font-semibold text-gray-500">Difference</p>
            <p className="text-sm font-bold text-gray-900 mt-1">B − A</p>
            <p className="text-xs text-gray-600">Positive means improvement.</p>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <ScorePill label="Overall" value={diff(a.scores?.overall, b.scores?.overall)} />
              <ScorePill label="Tech" value={diff(a.scores?.technical, b.scores?.technical)} />
              <ScorePill label="Comm" value={diff(a.scores?.communication, b.scores?.communication)} />
              <ScorePill label="PS" value={diff(a.scores?.problemSolving, b.scores?.problemSolving)} />
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <DashboardLayout>
      <div className="container mx-auto pt-8 pb-10 px-4 md:px-0">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-3xl font-bold text-black">Mock Interview History</h1>
            <p className="text-gray-600 mt-1">Track scores & feedback over time and compare attempts.</p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/mock-interview"
              className="text-sm font-semibold text-amber-700 hover:underline"
            >
              Back to Mock Interview
            </Link>
          </div>
        </div>

        <div className="mt-6">{renderComparison()}</div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          <div className="bg-[#FFFEF8] border border-amber-100 rounded-xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">Your Attempts</h2>
              <button
                onClick={() => loadHistory(pagination.page || 1)}
                className="text-sm font-semibold text-amber-700 hover:underline"
                disabled={loading}
              >
                Refresh
              </button>
            </div>

            {loading ? (
              <p className="text-sm text-gray-600 mt-4">Loading history…</p>
            ) : attempts.length === 0 ? (
              <div className="mt-4">
                <p className="text-sm text-gray-700">No saved attempts yet.</p>
                <p className="text-xs text-gray-500 mt-1">
                  Finish a mock interview and your evaluation will be saved automatically.
                </p>
              </div>
            ) : (
              <div className="mt-4 overflow-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-600">
                      <th className="py-2 pr-3 w-10">Cmp</th>
                      <th className="py-2 pr-3">Role</th>
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 pr-3">Overall</th>
                      <th className="py-2 pr-3">Tech</th>
                      <th className="py-2 pr-3">Comm</th>
                      <th className="py-2 pr-3 w-16">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attempts.map((a) => {
                      const isSelected = String(selectedId) === String(a._id);
                      const checked = compareIds.includes(String(a._id));
                      return (
                        <tr
                          key={a._id}
                          className={`border-t border-amber-100 hover:bg-amber-50/40 cursor-pointer ${
                            isSelected ? "bg-amber-50/70" : ""
                          }`}
                          onClick={() => setSelectedId(String(a._id))}
                        >
                          <td className="py-2 pr-3" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCompare(String(a._id))}
                              className="h-4 w-4"
                            />
                          </td>
                          <td className="py-2 pr-3 font-semibold text-gray-900">{a.jobRole}</td>
                          <td className="py-2 pr-3 text-gray-700">
                            {moment(a.createdAt).format("MMM D, YYYY")}
                          </td>
                          <td className="py-2 pr-3 font-bold text-amber-700">
                            {typeof a.scores?.overall === "number" ? `${a.scores.overall}/10` : "—"}
                          </td>
                          <td className="py-2 pr-3 text-gray-800">
                            {typeof a.scores?.technical === "number" ? `${a.scores.technical}/10` : "—"}
                          </td>
                          <td className="py-2 pr-3 text-gray-800">
                            {typeof a.scores?.communication === "number"
                              ? `${a.scores.communication}/10`
                              : "—"}
                          </td>
                          <td className="py-2 pr-3" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => handleDelete(String(a._id))}
                              className="text-xs font-semibold text-red-600 hover:underline"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {attempts.length > 0 && (
              <div className="flex items-center justify-between mt-4 text-xs text-gray-600">
                <span>
                  Page {pagination.page} / {pagination.totalPages} • Total {pagination.total}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    className="font-semibold text-amber-700 disabled:text-gray-400"
                    disabled={(pagination.page || 1) <= 1 || loading}
                    onClick={() => loadHistory((pagination.page || 1) - 1)}
                  >
                    Prev
                  </button>
                  <button
                    className="font-semibold text-amber-700 disabled:text-gray-400"
                    disabled={(pagination.page || 1) >= (pagination.totalPages || 1) || loading}
                    onClick={() => loadHistory((pagination.page || 1) + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="bg-[#FFFEF8] border border-amber-100 rounded-xl p-5 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900">Attempt Details</h2>
            {!selectedId ? (
              <p className="text-sm text-gray-600 mt-4">Select an attempt to view feedback.</p>
            ) : detailsLoading ? (
              <p className="text-sm text-gray-600 mt-4">Loading details…</p>
            ) : !selectedAttempt ? (
              <p className="text-sm text-gray-600 mt-4">No details found.</p>
            ) : (
              <div className="mt-4 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-gray-900">{selectedAttempt.jobRole}</p>
                    <p className="text-xs text-gray-600">
                      {moment(selectedAttempt.createdAt).format("MMM D, YYYY • h:mm A")} • Exp:{" "}
                      {selectedAttempt.experience}
                      {typeof selectedAttempt.meta?.questionCount === "number"
                        ? ` • Qs: ${selectedAttempt.meta.questionCount}`
                        : ""}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <ScorePill label="Overall" value={selectedAttempt.scores?.overall} />
                  <ScorePill label="Technical" value={selectedAttempt.scores?.technical} />
                  <ScorePill label="Communication" value={selectedAttempt.scores?.communication} />
                  <ScorePill label="Problem Solving" value={selectedAttempt.scores?.problemSolving} />
                </div>

                {selectedAttempt.summary?.hireRecommendation ? (
                  <div className="bg-white border border-gray-200 rounded-xl p-4">
                    <p className="text-xs font-semibold text-gray-500">Hire recommendation</p>
                    <p className="text-sm font-bold text-gray-900 mt-1">
                      {selectedAttempt.summary.hireRecommendation}
                    </p>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white border border-gray-200 rounded-xl p-4">
                    <p className="text-xs font-semibold text-gray-500 mb-2">Strengths</p>
                    {selectedAttempt.summary?.strengths?.length ? (
                      <ul className="list-disc ml-5 text-sm text-gray-800 space-y-1">
                        {selectedAttempt.summary.strengths.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-gray-600">—</p>
                    )}
                  </div>
                  <div className="bg-white border border-gray-200 rounded-xl p-4">
                    <p className="text-xs font-semibold text-gray-500 mb-2">Weaknesses</p>
                    {selectedAttempt.summary?.weaknesses?.length ? (
                      <ul className="list-disc ml-5 text-sm text-gray-800 space-y-1">
                        {selectedAttempt.summary.weaknesses.map((w, idx) => (
                          <li key={idx}>{w}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-gray-600">—</p>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-gray-200 rounded-xl p-4">
                  <p className="text-xs font-semibold text-gray-500 mb-2">Improvement suggestions</p>
                  {selectedAttempt.summary?.improvementSuggestions?.length ? (
                    <ul className="list-disc ml-5 text-sm text-gray-800 space-y-1">
                      {selectedAttempt.summary.improvementSuggestions.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-gray-600">—</p>
                  )}
                </div>

                {selectedAttempt.summary?.overallFeedback ? (
                  <div className="bg-white border border-gray-200 rounded-xl p-4">
                    <p className="text-xs font-semibold text-gray-500 mb-2">Overall feedback</p>
                    <p className="text-sm text-gray-800 leading-relaxed">
                      {selectedAttempt.summary.overallFeedback}
                    </p>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default MockInterviewHistory;

