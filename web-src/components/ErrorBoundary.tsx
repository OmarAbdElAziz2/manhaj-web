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
    const ar = typeof window === "undefined" ? true : (window.localStorage.getItem("mh_locale") || "ar") === "ar";
    const L = (a: string, e: string) => (ar ? a : e);
    if (this.state.error) {
      return (
        <div className="card" style={{ margin: "2rem auto", maxWidth: 640 }}>
          <h2 style={{ marginBottom: ".5rem" }}>{L("حصل خطأ في الصفحة دي", "Something went wrong on this page")}</h2>
          <p className="small muted" style={{ marginBottom: ".6rem" }}>{L("ابعت الرسالة دي للدعم وبتتصلح فورًا.", "Send this message to support and it gets fixed right away.")}</p>
          <pre dir="ltr" style={{ whiteSpace: "pre-wrap", fontSize: 12, background: "#f6f6f4", padding: 12, borderRadius: 10 }}>
            {String(this.state.error?.message || this.state.error)}
          </pre>
          <button className="btn btn-primary btn-sm" onClick={() => location.reload()}>{L("جرّب تاني", "Try again")}</button>
        </div>
      );
    }
    return this.props.children;
  }
}
