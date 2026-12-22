"use client";

import React from "react";

/** حاجز أخطاء: بدل صفحة بيضا، بيوري الخطأ نفسه — عشان أي عطل يبان فورًا */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error("page error", error);
  }
  render() {
    if (this.state.error) {
      return (
        <div className="card" style={{ margin: "2rem auto", maxWidth: 640 }}>
          <h2 style={{ marginBottom: ".5rem" }}>حصل خطأ في الصفحة دي</h2>
          <p className="small muted" style={{ marginBottom: ".6rem" }}>ابعت الرسالة دي للدعم وبتتصلح فورًا.</p>
          <pre dir="ltr" style={{ whiteSpace: "pre-wrap", fontSize: 12, background: "#f6f6f4", padding: 12, borderRadius: 10 }}>
            {String(this.state.error?.message || this.state.error)}
          </pre>
          <button className="btn btn-primary btn-sm" onClick={() => location.reload()}>جرّب تاني</button>
        </div>
      );
    }
    return this.props.children;
  }
}
