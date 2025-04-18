import React, { useState } from "react";
import { createPortal } from "react-dom";
import Button from "../ui/Button";

type FeedbackModalProps = {
  open: boolean;
  onClose: () => void;
  sessionId: string;
  userId?: string | null;
  canShareUserId?: boolean;
};

interface FeedbackPayload {
  rating: number | null;
  text: string;
  sessionId: string;
  userId?: string;
}

const FeedbackModal: React.FC<FeedbackModalProps> = ({
  open,
  onClose,
  sessionId,
  userId,
  canShareUserId = false,
}) => {
  const [rating, setRating] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(false);

    try {
      const payload: FeedbackPayload = {
        rating,
        text,
        sessionId,
      };
      if (canShareUserId && userId) {
        payload.userId = userId;
      }
      const res = await fetch(`/api/feedback/${sessionId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error("Failed to submit feedback");
      }
      setSuccess(true);
      setText("");
      setRating(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setSubmitting(false);
    }
  };

  // Simple star rating UI
  const renderStars = () => (
    <div style={{ display: "flex", gap: 4, marginBottom: 8 }}>
      {[1, 2, 3, 4, 5].map((star) => (
        <span
          key={star}
          style={{
            fontSize: 28,
            cursor: "pointer",
            color: rating && rating >= star ? "#fbbf24" : "#d1d5db",
            transition: "color 0.2s",
          }}
          onClick={() => setRating(star)}
          aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
        >
          ★
        </span>
      ))}
    </div>
  );

  // Modal overlay and content
  return createPortal(
    <div
      style={{
        position: "fixed",
        zIndex: 1000,
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        background: "rgba(0,0,0,0.35)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
      onClick={onClose}
      aria-modal="true"
      role="dialog"
    >
      <div
        style={{
          background: "#fff",
          borderRadius: 8,
          padding: 24,
          minWidth: 320,
          maxWidth: 400,
          boxShadow: "0 2px 16px rgba(0,0,0,0.15)",
          position: "relative",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          style={{
            position: "absolute",
            top: 12,
            right: 12,
            background: "none",
            border: "none",
            fontSize: 20,
            cursor: "pointer",
            color: "#888",
          }}
          aria-label="Close"
        >
          ×
        </button>
        <h2 style={{ marginBottom: 12, fontSize: 20, fontWeight: 600 }}>
          Give Feedback
        </h2>
        <form onSubmit={handleSubmit}>
          <label style={{ fontWeight: 500, marginBottom: 4, display: "block" }}>
            How would you rate your interview experience?
          </label>
          {renderStars()}
          <label
            htmlFor="feedback-text"
            style={{ fontWeight: 500, marginTop: 12, display: "block" }}
          >
            Additional comments (optional)
          </label>
          <textarea
            id="feedback-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            style={{
              width: "100%",
              marginTop: 4,
              marginBottom: 12,
              borderRadius: 4,
              border: "1px solid #d1d5db",
              padding: 8,
              fontSize: 15,
              resize: "vertical",
            }}
            maxLength={1000}
            placeholder="Share your thoughts, suggestions, or report any issues..."
          />
          {canShareUserId && (
            <div style={{ marginBottom: 8 }}>
              <label style={{ fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={canShareUserId}
                  readOnly
                  style={{ marginRight: 4 }}
                />
                I consent to share my user ID with this feedback.
              </label>
            </div>
          )}
          <Button
            type="submit"
            disabled={submitting || !rating}
            style={{ width: "100%", marginTop: 8 }}
          >
            {submitting ? "Submitting..." : "Submit Feedback"}
          </Button>
          {success && (
            <div style={{ color: "#16a34a", marginTop: 10 }}>
              Thank you for your feedback!
            </div>
          )}
          {error && (
            <div style={{ color: "#dc2626", marginTop: 10 }}>{error}</div>
          )}
        </form>
      </div>
    </div>,
    document.body
  );
};

export default FeedbackModal;