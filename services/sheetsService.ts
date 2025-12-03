import { StudentResult } from "../types";

export const sendToGoogleSheet = async (result: StudentResult, scriptUrl: string): Promise<boolean> => {
  if (!scriptUrl) return false;

  try {
    // We use no-cors mode because Google Apps Script redirects often cause CORS issues in browser fetch.
    // 'no-cors' means we can send data, but we won't get a readable response (it will be opaque).
    // This is sufficient for a "fire and forget" logging system.
    await fetch(scriptUrl, {
      method: "POST",
      mode: "no-cors",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        studentName: result.studentName,
        className: result.className,
        score: result.score,
        totalQuestions: result.totalQuestions,
        timeTaken: formatTime(result.timeTakenSeconds),
        date: new Date(result.date).toLocaleDateString() + ' ' + new Date(result.date).toLocaleTimeString(),
        rawDate: result.date
      }),
    });
    return true;
  } catch (error) {
    console.error("Failed to save to Google Sheet:", error);
    return false;
  }
};

const formatTime = (seconds: number): string => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};
