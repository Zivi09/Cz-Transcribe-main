"use client";

import { useState } from "react";

export default function TranscriptRow({ transcript }: { transcript: any }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <tr className="border-b hover:bg-gray-50">
      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
        {transcript.filename}
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
        {new Date(transcript.createdAt).toLocaleDateString()}
      </td>
      <td className="px-6 py-4 text-sm text-gray-500">
        <div className={expanded ? "" : "truncate max-w-xs"}>
          {transcript.transcript}
        </div>
        <button
          onClick={() => setExpanded(!expanded)}
          className="text-indigo-600 hover:text-indigo-900 text-xs mt-1"
        >
          {expanded ? "Show Less" : "View Full"}
        </button>
      </td>
    </tr>
  );
}
