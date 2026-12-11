import { useEffect, useRef, useState } from "react";
import "./index.css";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const INITIAL_HISTORY = [
  {
    document: "X1234567",
    type: "Passport",
    date: "04 Sep 2026",
    riskScore: "4.2%",
    status: "PASSED",
  },
  {
    document: "X1234567 (Tampered)",
    type: "Passport",
    date: "03 Sep 2026",
    riskScore: "95.0%",
    status: "FLAGGED",
  },
];

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showSignup, setShowSignup] = useState(false);
  const [activePage, setActivePage] = useState("dashboard");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // DOCUMENT STATE
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState(null);

  // FACE / LIVE FRAME STATE
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState("user");
  const [cameraError, setCameraError] = useState("");
  const [faceImage, setFaceImage] = useState(null);
  const [faceBlob, setFaceBlob] = useState(null);
  const [faceSource, setFaceSource] = useState(null);

  // VERIFICATION REQUEST & RESULT STATE
  const [analyzing, setAnalyzing] = useState(false);
  const [apiError, setApiError] = useState("");
  const [result, setResult] = useState(null);

  // DYNAMIC HISTORY
  const [historyList, setHistoryList] = useState(INITIAL_HISTORY);

  // Helper to safely replace blob object URLs without leaking memory
  const updatePreviewUrl = (nextUrl) => {
    setPreview((prevUrl) => {
      if (prevUrl && prevUrl.startsWith("blob:")) {
        URL.revokeObjectURL(prevUrl);
      }
      return nextUrl;
    });
  };

  const updateFaceUrl = (nextUrl) => {
    setFaceImage((prevUrl) => {
      if (prevUrl && prevUrl.startsWith("blob:")) {
        URL.revokeObjectURL(prevUrl);
      }
      return nextUrl;
    });
  };

  // Fetch persisted SQLite history when logged in (if backend exposes /api/v1/history)
  useEffect(() => {
    if (!isLoggedIn) return;

    let cancelled = false;
    const loadHistory = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/history`, {
          headers: { "ngrok-skip-browser-warning": "true" },
        });
        if (!res.ok) return;
        const rows = await res.json();
        if (!cancelled && Array.isArray(rows) && rows.length > 0) {
          setHistoryList(
            rows.map((r) => ({
              document: r.document_name || r.session_id || "Document",
              type: r.document_type || "Document",
              date: r.created_at || "Recent",
              riskScore: `${Number(r.risk_score ?? 0).toFixed(1)}%`,
              status: r.status || "FLAGGED",
            }))
          );
        }
      } catch {
        // Keep local fallback history if backend /history is offline or not enabled
      }
    };

    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [isLoggedIn]);

  // ================= AUTH =================
  const handleLogin = (e) => {
    e.preventDefault();
    if (!email || !password) {
      alert("Please enter email and password.");
      return;
    }
    setIsLoggedIn(true);
  };

  const handleSignup = (e) => {
    e.preventDefault();
    if (!email || !password) {
      alert("Please enter all details.");
      return;
    }
    alert("Account created successfully!");
    setShowSignup(false);
    setIsLoggedIn(true);
  };

  // ================= DOCUMENT HANDLERS =================
  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      alert("File size should be less than 10 MB.");
      return;
    }

    setSelectedFile(file);
    setResult(null);
    setApiError("");

    if (file.type.startsWith("image/")) {
      updatePreviewUrl(URL.createObjectURL(file));
    } else {
      updatePreviewUrl(null);
    }
  };

  // ================= CAMERA & FACE HANDLERS =================
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const startCamera = async (facing = cameraFacing) => {
    try {
      setCameraError("");
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setCameraFacing(facing);
      setCameraActive(true);
    } catch (error) {
      console.error(error);
      setCameraActive(false);
      setCameraError(
        "Camera access failed. Allow camera permission or upload a face image instead."
      );
    }
  };

  // Attach MediaStream to <video> once rendered
  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraActive]);

  const switchCamera = async () => {
    const nextFacing = cameraFacing === "user" ? "environment" : "user";
    await startCamera(nextFacing);
  };

  const captureFace = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;

    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    updateFaceUrl(canvas.toDataURL("image/jpeg", 0.9));
    canvas.toBlob(
      (blob) => {
        if (blob) setFaceBlob(blob);
      },
      "image/jpeg",
      0.9
    );

    setFaceSource("camera");
    stopCamera();
  };

  const handleFaceUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please upload a JPG, JPEG, or PNG image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      alert("Image size should be less than 10 MB.");
      return;
    }

    stopCamera();
    updateFaceUrl(URL.createObjectURL(file));
    setFaceBlob(file);
    setFaceSource("upload");
  };

  const resetFace = () => {
    stopCamera();
    updateFaceUrl(null);
    setFaceBlob(null);
    setFaceSource(null);
    setCameraError("");
  };

  // ================= COMBINED VERIFICATION CALL =================
  const runCombinedVerification = async () => {
    if (!selectedFile) {
      alert("Please upload a document first.");
      return;
    }

    stopCamera();
    setAnalyzing(true);
    setResult(null);
    setApiError("");

    try {
      const formData = new FormData();
      formData.append("document_image", selectedFile);

      if (faceBlob) {
        formData.append("live_frame", faceBlob, "live_frame.jpg");
      }

      const response = await fetch(`${API_BASE_URL}/api/v1/verify`, {
        method: "POST",
        headers: {
          "ngrok-skip-browser-warning": "true",
        },
        body: formData,
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Backend error (${response.status}): ${errText}`);
      }

      const data = await response.json();
      setResult(data);

      const today = new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });

      setHistoryList((prev) => [
        {
          document:
            data.extracted_data?.mrz_validation?.document_number ||
            selectedFile.name,
          type: data.extracted_data?.document_type || "Document",
          date: today,
          riskScore: `${Number(data.risk_score ?? 0).toFixed(1)}%`,
          status: data.status || "FLAGGED",
        },
        ...prev,
      ]);
    } catch (error) {
      console.error("Verification API error:", error);
      setApiError(
        error.message ||
          "Failed to reach NexusMind Backend. Ensure FastAPI is running on port 8000."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const resetAll = () => {
    setSelectedFile(null);
    updatePreviewUrl(null);
    resetFace();
    setResult(null);
    setApiError("");
    setAnalyzing(false);
  };

  useEffect(() => {
    if (activePage !== "verify") {
      stopCamera();
    }
    return () => stopCamera();
  }, [activePage]);

  // ================= AUTH SCREEN =================
  if (!isLoggedIn) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-logo">
            <div className="logo-icon">N</div>
            <div>
              <h2>NexusMind</h2>
              <span>AI Identity Screening</span>
            </div>
          </div>

          <div className="auth-header">
            <span className="badge">AI POWERED SECURITY</span>
            <h1>{showSignup ? "Create your account" : "Welcome back"}</h1>
            <p>
              {showSignup
                ? "Create an account to start secure verification."
                : "Login to access your verification dashboard."}
            </p>
          </div>

          <form onSubmit={showSignup ? handleSignup : handleLogin}>
            {showSignup && (
              <div className="input-group">
                <label>Full Name</label>
                <input type="text" placeholder="Enter your name" />
              </div>
            )}

            <div className="input-group">
              <label>Email Address</label>
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="input-group">
              <label>Password</label>
              <input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {!showSignup && (
              <div className="forgot-password">Forgot password?</div>
            )}

            <button type="submit" className="auth-btn">
              {showSignup ? "Create Account" : "Login to Dashboard"}
            </button>
          </form>

          <div className="auth-divider">
            <span>OR</span>
          </div>

          <div className="auth-switch">
            {showSignup ? "Already have an account?" : "Don't have an account?"}
            <button type="button" onClick={() => setShowSignup(!showSignup)}>
              {showSignup ? "Login" : "Create Account"}
            </button>
          </div>

          <div className="security-note">
            🔒 Connected to NexusMind Gateway ({API_BASE_URL})
          </div>
        </div>
      </div>
    );
  }

  const isPassed = result?.status === "PASSED";
  const riskPercent = Math.min(
    100,
    Math.max(0, Number(result?.risk_score ?? 0))
  );

  // Extract optional fields if backend schema includes them
  const ext = result?.extracted_data || {};
  const mrz = ext.mrz_validation || {};
  const extractedDob =
    ext.date_of_birth || ext.dob || mrz.date_of_birth || mrz.dob || "Not detected";
  const extractedExpiry =
    ext.expiry_date || mrz.expiry_date || "Not detected";
  const extractedNationality =
    ext.nationality || mrz.nationality || "Not detected";

  // Normalize base64 heatmap so both raw base64 and data URIs render safely
  const heatmapSrc = (() => {
    const raw = result?.forensics?.gradcam_heatmap_base64;
    if (!raw || raw === "Unavailable" || raw.length <= 40) return null;
    if (raw.startsWith("data:image/") || raw.startsWith("http")) return raw;
    return `data:image/png;base64,${raw}`;
  })();

  const biometricSummary = !faceBlob
    ? "Skipped (no live_frame)"
    : result?.biometrics?.is_live_match
    ? `Matched (${((result.biometrics?.confidence_score ?? 0) * 100).toFixed(0)}%)`
    : `Mismatch (${((result?.biometrics?.confidence_score ?? 0) * 100).toFixed(0)}%)`;

  return (
    <div className="app">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="logo">
          <div className="logo-icon">N</div>
          <div>
            <h2>NexusMind</h2>
            <span>XAI Screening Gateway</span>
          </div>
        </div>

        <nav className="navigation">
          <button
            type="button"
            className={
              activePage === "dashboard" ? "nav-item active" : "nav-item"
            }
            onClick={() => setActivePage("dashboard")}
          >
            <span>⌂</span>
            Dashboard
          </button>

          <button
            type="button"
            className={activePage === "verify" ? "nav-item active" : "nav-item"}
            onClick={() => setActivePage("verify")}
          >
            <span>◈</span>
            Verify (Doc + Face)
          </button>

          <button
            type="button"
            className={
              activePage === "history" ? "nav-item active" : "nav-item"
            }
            onClick={() => setActivePage("history")}
          >
            <span>◷</span>
            Verification History
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="security-box">
            <div className="security-icon">✓</div>
            <div>
              <strong>API Gateway Linked</strong>
              <p>{API_BASE_URL}</p>
            </div>
          </div>

          <button
            type="button"
            className="logout-btn"
            onClick={() => {
              resetAll();
              setIsLoggedIn(false);
              setActivePage("dashboard");
            }}
          >
            Logout
          </button>
        </div>
      </aside>

      {/* MAIN */}
      <main className="main">
        <header className="topbar">
          <div>
            <h1>
              {activePage === "dashboard"
                ? "Dashboard"
                : activePage === "verify"
                ? "Unified Document & Face Verification"
                : "Verification History"}
            </h1>
            <p>MRZ checksums, pixel forensics, biometric matching & XAI audit</p>
          </div>

          <div className="profile">
            <div className="profile-avatar">O</div>
            <div>
              <strong>Screening Officer</strong>
              <span>NexusMind Console</span>
            </div>
          </div>
        </header>

        {/* ================= DASHBOARD ================= */}
        {activePage === "dashboard" && (
          <section className="content">
            <div className="welcome-card">
              <div>
                <span className="badge">NEXUSMIND AI GATEWAY</span>
                <h2>
                  Unified document & face screening,
                  <br />
                  with Explainable AI.
                </h2>
                <p>
                  Verify identity documents alongside a live camera or selfie
                  capture in one step, backed by ICAO MRZ math traps, ELA pixel
                  forensics, and SHA-256 audit hashes.
                </p>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => setActivePage("verify")}
                >
                  Start Doc + Face Verification →
                </button>
              </div>

              <div className="ai-visual">
                <div className="scan-circle">
                  <div className="scan-inner">XAI</div>
                </div>
              </div>
            </div>

            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon blue">✓</div>
                <div>
                  <p>Total Verifications</p>
                  <h3>{1246 + historyList.length}</h3>
                  <span className="positive">Live session active</span>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon green">✓</div>
                <div>
                  <p>Passed Checks</p>
                  <h3>
                    {1086 +
                      historyList.filter((h) => h.status === "PASSED").length}
                  </h3>
                  <span className="positive">MRZ & ELA verified</span>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon orange">!</div>
                <div>
                  <p>Flagged Checks</p>
                  <h3>
                    {160 +
                      historyList.filter((h) => h.status !== "PASSED").length}
                  </h3>
                  <span className="warning">Requires officer review</span>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon purple">AI</div>
                <div>
                  <p>Verification Modes</p>
                  <h3>Doc + Face</h3>
                  <span className="positive">Single POST /verify</span>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ================= UNIFIED DOC + FACE VERIFICATION ================= */}
        {activePage === "verify" && (
          <section className="content">
            <div className="upload-container">
              <div className="upload-header">
                <span className="badge">MULTIMODAL VERIFICATION</span>
                <h2>Document Upload & Live Face Check</h2>
                <p>
                  Attach your document (<code>document_image</code>) and
                  optionally capture or upload a face image (
                  <code>live_frame</code>), then run both together against{" "}
                  <code>{API_BASE_URL}/api/v1/verify</code>.
                </p>
              </div>

              {apiError && (
                <div className="camera-error" style={{ marginBottom: "20px" }}>
                  ⚠️ {apiError}
                </div>
              )}

              {!analyzing && !result && (
                <>
                  {/* SIDE-BY-SIDE DOCUMENT + FACE INPUTS */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(320px, 1fr))",
                      gap: "20px",
                      marginBottom: "24px",
                    }}
                  >
                    {/* LEFT: DOCUMENT UPLOAD */}
                    <div
                      style={{
                        border: "1px solid #eaecf0",
                        borderRadius: "14px",
                        padding: "20px",
                        background: "#fcfcfd",
                      }}
                    >
                      <span className="badge">STEP 1 • DOCUMENT</span>
                      <h3 style={{ margin: "10px 0 6px" }}>
                        Identity Document
                      </h3>
                      <p
                        style={{
                          fontSize: "12px",
                          color: "#667085",
                          marginBottom: "14px",
                        }}
                      >
                        Upload passport or ID image/PDF (max 10 MB).
                      </p>

                      {!selectedFile ? (
                        <div
                          className="upload-box"
                          style={{ minHeight: "220px", padding: "20px" }}
                        >
                          <div className="upload-icon">↑</div>
                          <h4 style={{ marginTop: "10px" }}>
                            Select Document File
                          </h4>
                          <label
                            className="upload-btn"
                            style={{ marginTop: "12px" }}
                          >
                            Choose Document
                            <input
                              type="file"
                              hidden
                              accept=".jpg,.jpeg,.png,.pdf"
                              onChange={handleFileChange}
                            />
                          </label>
                        </div>
                      ) : (
                        <div>
                          {preview ? (
                            <img
                              src={preview}
                              alt="Document Preview"
                              style={{
                                width: "100%",
                                maxHeight: "190px",
                                objectFit: "contain",
                                borderRadius: "10px",
                                background: "#eef2f6",
                                marginBottom: "12px",
                              }}
                            />
                          ) : (
                            <div
                              style={{
                                padding: "24px",
                                background: "#eef2f6",
                                borderRadius: "10px",
                                textAlign: "center",
                                marginBottom: "12px",
                              }}
                            >
                              📄 {selectedFile.name}
                            </div>
                          )}

                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: "10px",
                              flexWrap: "wrap",
                            }}
                          >
                            <span
                              style={{
                                fontSize: "12px",
                                fontWeight: 600,
                                wordBreak: "break-all",
                              }}
                            >
                              {selectedFile.name}
                            </span>
                            <label
                              className="upload-btn"
                              style={{
                                background: "#475467",
                                padding: "7px 12px",
                                fontSize: "12px",
                              }}
                            >
                              Replace
                              <input
                                type="file"
                                hidden
                                accept=".jpg,.jpeg,.png,.pdf"
                                onChange={handleFileChange}
                              />
                            </label>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* RIGHT: FACE VERIFICATION (LIVE CAMERA OR UPLOAD) */}
                    <div
                      style={{
                        border: "1px solid #eaecf0",
                        borderRadius: "14px",
                        padding: "20px",
                        background: "#fcfcfd",
                      }}
                    >
                      <span className="badge">STEP 2 • FACE / BIOMETRIC</span>
                      <h3 style={{ margin: "10px 0 6px" }}>
                        Face Capture or Selfie
                      </h3>
                      <p
                        style={{
                          fontSize: "12px",
                          color: "#667085",
                          marginBottom: "14px",
                        }}
                      >
                        Capture live camera frame or upload a face photo to send
                        as <code>live_frame</code>.
                      </p>

                      {cameraError && (
                        <div
                          className="camera-error"
                          style={{ marginBottom: "12px" }}
                        >
                          ⚠️ {cameraError}
                        </div>
                      )}

                      {cameraActive && !faceImage && (
                        <div>
                          <div
                            style={{
                              position: "relative",
                              borderRadius: "10px",
                              overflow: "hidden",
                              background: "#101828",
                              height: "190px",
                              marginBottom: "12px",
                            }}
                          >
                            <video
                              ref={videoRef}
                              autoPlay
                              playsInline
                              muted
                              style={{
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                              }}
                            />
                          </div>

                          <div
                            style={{
                              display: "flex",
                              gap: "8px",
                              flexWrap: "wrap",
                            }}
                          >
                            <button
                              type="button"
                              className="upload-btn"
                              style={{
                                background: "#475467",
                                padding: "8px 12px",
                                fontSize: "12px",
                              }}
                              onClick={switchCamera}
                            >
                              🔄{" "}
                              {cameraFacing === "user"
                                ? "Use Back Cam"
                                : "Use Front Cam"}
                            </button>

                            <button
                              type="button"
                              className="upload-btn"
                              style={{
                                padding: "8px 12px",
                                fontSize: "12px",
                              }}
                              onClick={captureFace}
                            >
                              📸 Capture Frame
                            </button>

                            <button
                              type="button"
                              className="upload-btn"
                              style={{
                                background: "#b42318",
                                padding: "8px 12px",
                                fontSize: "12px",
                              }}
                              onClick={stopCamera}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {!cameraActive && !faceImage && (
                        <div
                          className="upload-box"
                          style={{ minHeight: "220px", padding: "20px" }}
                        >
                          <div className="upload-icon">👤</div>
                          <h4 style={{ marginTop: "10px" }}>
                            Add Live or Uploaded Face
                          </h4>
                          <div
                            style={{
                              display: "flex",
                              gap: "10px",
                              marginTop: "12px",
                              flexWrap: "wrap",
                              justifyContent: "center",
                            }}
                          >
                            <button
                              type="button"
                              className="upload-btn"
                              onClick={() => startCamera("user")}
                            >
                              📷 Start Camera
                            </button>

                            <label
                              className="upload-btn"
                              style={{ background: "#475467" }}
                            >
                              🖼️ Upload Face
                              <input
                                type="file"
                                hidden
                                accept=".jpg,.jpeg,.png"
                                onChange={handleFaceUpload}
                              />
                            </label>
                          </div>
                        </div>
                      )}

                      {faceImage && (
                        <div>
                          <img
                            src={faceImage}
                            alt="Captured Face"
                            style={{
                              width: "100%",
                              maxHeight: "190px",
                              objectFit: "contain",
                              borderRadius: "10px",
                              background: "#eef2f6",
                              marginBottom: "12px",
                            }}
                          />

                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: "10px",
                              flexWrap: "wrap",
                            }}
                          >
                            <span
                              style={{
                                fontSize: "12px",
                                fontWeight: 600,
                                color: "#027a48",
                              }}
                            >
                              ✓{" "}
                              {faceSource === "camera"
                                ? "Live camera frame ready"
                                : "Uploaded face ready"}
                            </span>
                            <button
                              type="button"
                              className="upload-btn"
                              style={{
                                background: "#475467",
                                padding: "7px 12px",
                                fontSize: "12px",
                              }}
                              onClick={resetFace}
                            >
                              Remove / Retake
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* SINGLE COMBINED SUBMIT BAR */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "16px 20px",
                      borderRadius: "12px",
                      background: "#f8fafc",
                      border: "1px solid #eaecf0",
                      gap: "12px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ fontSize: "12px", color: "#475467" }}>
                      <strong>Ready to submit:</strong>{" "}
                      {selectedFile ? selectedFile.name : "No document yet"} •{" "}
                      <strong>Biometric frame:</strong>{" "}
                      {faceBlob ? "Attached ✓" : "Optional (not attached)"}
                    </div>

                    <button
                      type="button"
                      className="primary-btn"
                      disabled={!selectedFile}
                      style={{
                        marginTop: 0,
                        background: selectedFile ? "#2563eb" : "#98a2b3",
                        color: "white",
                        cursor: selectedFile ? "pointer" : "not-allowed",
                      }}
                      onClick={runCombinedVerification}
                    >
                      Run Full Verification (Doc + Face) →
                    </button>
                  </div>
                </>
              )}

              {analyzing && (
                <div
                  style={{
                    padding: "48px 20px",
                    textAlign: "center",
                    background: "#eff6ff",
                    borderRadius: "14px",
                  }}
                >
                  <h3>Running NexusMind Multimodal Pipeline...</h3>
                  <p style={{ color: "#667085", marginTop: "8px" }}>
                    Extracting text & MRZ, validating checksums, running pixel
                    forensics
                    {faceBlob ? ", and matching live face frame" : ""}...
                  </p>
                </div>
              )}

              {/* ================= RESULT & XAI EVIDENCE ================= */}
              {result && (
                <div
                  style={{
                    padding: "28px",
                    borderRadius: "16px",
                    background: isPassed ? "#ecfdf3" : "#fef3f2",
                    border: `1px solid ${isPassed ? "#abefc6" : "#fecdca"}`,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "12px",
                    }}
                  >
                    <div>
                      <span
                        className="badge"
                        style={{
                          background: isPassed ? "#d1fadf" : "#fee4e2",
                          color: isPassed ? "#027a48" : "#b42318",
                        }}
                      >
                        VERIFICATION RESULT • {result.session_id || "SESSION"}
                      </span>
                      <h2
                        style={{
                          color: isPassed ? "#027a48" : "#b42318",
                          fontSize: "28px",
                          marginTop: "8px",
                        }}
                      >
                        {result.status}
                      </h2>
                    </div>

                    <div
                      style={{
                        background: "white",
                        padding: "14px 20px",
                        borderRadius: "12px",
                        border: "1px solid #eaecf0",
                        textAlign: "right",
                      }}
                    >
                      <span style={{ fontSize: "11px", color: "#667085" }}>
                        RISK SCORE
                      </span>
                      <div
                        style={{
                          fontSize: "24px",
                          fontWeight: 800,
                          color: isPassed ? "#027a48" : "#b42318",
                        }}
                      >
                        {riskPercent.toFixed(1)} / 100
                      </div>
                    </div>
                  </div>

                  {/* STRUCTURED XAI EVIDENCE BREAKDOWN */}
                  <div
                    style={{
                      marginTop: "18px",
                      padding: "18px",
                      background: "white",
                      borderRadius: "12px",
                      border: "1px solid #eaecf0",
                    }}
                  >
                    <strong style={{ fontSize: "13px", color: "#172033" }}>
                      Explainable AI (XAI) Evidence & Decision Signals
                    </strong>

                    <div
                      style={{
                        marginTop: "12px",
                        display: "grid",
                        gridTemplateColumns:
                          "repeat(auto-fit, minmax(210px, 1fr))",
                        gap: "10px",
                        fontSize: "12px",
                      }}
                    >
                      <div
                        style={{
                          padding: "10px 12px",
                          borderRadius: "8px",
                          background: "#f8fafc",
                        }}
                      >
                        <strong>1. MRZ & Checksums</strong>
                        <p style={{ marginTop: "4px", color: "#475467" }}>
                          {mrz.is_valid_checksum
                            ? "ICAO checksums verified"
                            : "Checksum mismatch / missing TD3 MRZ"}
                        </p>
                      </div>

                      <div
                        style={{
                          padding: "10px 12px",
                          borderRadius: "8px",
                          background: "#f8fafc",
                        }}
                      >
                        <strong>2. Pixel Forensics (ELA)</strong>
                        <p style={{ marginTop: "4px", color: "#475467" }}>
                          {result.forensics?.pixel_tamper_detected
                            ? `Tamper signal flagged (ELA: ${
                                result.forensics?.ela_anomaly_score ?? "N/A"
                              })`
                            : `No high-risk tamper detected (ELA: ${
                                result.forensics?.ela_anomaly_score ?? "N/A"
                              })`}
                        </p>
                      </div>

                      <div
                        style={{
                          padding: "10px 12px",
                          borderRadius: "8px",
                          background: "#f8fafc",
                        }}
                      >
                        <strong>3. Biometric Face Check</strong>
                        <p style={{ marginTop: "4px", color: "#475467" }}>
                          {biometricSummary}
                        </p>
                      </div>
                    </div>

                    <p
                      style={{
                        marginTop: "12px",
                        fontSize: "13px",
                        lineHeight: "1.6",
                        color: "#172033",
                      }}
                    >
                      <strong>Narrative Summary:</strong> {result.evidence_chain}
                    </p>
                  </div>

                  {/* EXTRACTED FIELDS + FORENSICS + AUDIT */}
                  <div
                    style={{
                      marginTop: "16px",
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(220px, 1fr))",
                      gap: "14px",
                    }}
                  >
                    <div
                      style={{
                        background: "white",
                        padding: "14px",
                        borderRadius: "12px",
                        border: "1px solid #eaecf0",
                        fontSize: "12px",
                      }}
                    >
                      <strong style={{ color: "#667085" }}>
                        EXTRACTED IDENTITY DETAILS
                      </strong>
                      <p style={{ marginTop: "6px" }}>
                        <strong>Full Name:</strong> {ext.full_name || "N/A"}
                      </p>
                      <p style={{ marginTop: "4px" }}>
                        <strong>Document Type:</strong>{" "}
                        {ext.document_type || "N/A"}
                      </p>
                      <p style={{ marginTop: "4px" }}>
                        <strong>Document No.:</strong>{" "}
                        {mrz.document_number || "N/A"}
                      </p>
                      <p style={{ marginTop: "4px" }}>
                        <strong>DOB:</strong> {extractedDob}
                      </p>
                      <p style={{ marginTop: "4px" }}>
                        <strong>Expiry / Nationality:</strong> {extractedExpiry}{" "}
                        • {extractedNationality}
                      </p>
                    </div>

                    <div
                      style={{
                        background: "white",
                        padding: "14px",
                        borderRadius: "12px",
                        border: "1px solid #eaecf0",
                        fontSize: "12px",
                      }}
                    >
                      <strong style={{ color: "#667085" }}>
                        FORENSIC & AUDIT FINGERPRINT
                      </strong>
                      <p style={{ marginTop: "6px" }}>
                        <strong>MRZ Valid:</strong>{" "}
                        {mrz.is_valid_checksum ? "Yes ✓" : "No ✕"}
                      </p>
                      <p style={{ marginTop: "4px" }}>
                        <strong>Pixel Tamper:</strong>{" "}
                        {result.forensics?.pixel_tamper_detected
                          ? "Detected ⚠️"
                          : "Clean ✓"}
                      </p>
                      <p style={{ marginTop: "4px" }}>
                        <strong>Biometrics:</strong> {biometricSummary}
                      </p>
                      <p
                        style={{
                          marginTop: "8px",
                          wordBreak: "break-all",
                          fontFamily: "monospace",
                          fontSize: "11px",
                          color: "#475467",
                        }}
                      >
                        <strong>SHA-256:</strong> {result.audit_hash}
                      </p>
                    </div>
                  </div>

                  {heatmapSrc && (
                    <div
                      style={{
                        marginTop: "16px",
                        background: "white",
                        padding: "14px",
                        borderRadius: "12px",
                        border: "1px solid #eaecf0",
                      }}
                    >
                      <strong style={{ fontSize: "12px", color: "#344054" }}>
                        Grad-CAM / Forensics Heatmap
                      </strong>
                      <img
                        src={heatmapSrc}
                        alt="Forensics Heatmap"
                        style={{
                          marginTop: "10px",
                          maxHeight: "220px",
                          borderRadius: "8px",
                          display: "block",
                        }}
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    className="new-verification-btn"
                    onClick={resetAll}
                  >
                    Verify Another Document & Face
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ================= HISTORY ================= */}
        {activePage === "history" && (
          <section className="content">
            <div className="history-card">
              <div className="section-header">
                <div>
                  <h2>Verification History</h2>
                  <p>Recent document and biometric verification runs</p>
                </div>
              </div>

              <div className="table">
                <div className="table-row table-heading">
                  <span>Document</span>
                  <span>Type</span>
                  <span>Date</span>
                  <span>Risk Score</span>
                  <span>Status</span>
                </div>

                {historyList.map((item, idx) => (
                  <div className="table-row" key={idx}>
                    <span>{item.document}</span>
                    <span>{item.type}</span>
                    <span>{item.date}</span>
                    <span>{item.riskScore}</span>
                    <span
                      className={
                        item.status === "PASSED"
                          ? "status verified"
                          : "status review"
                      }
                    >
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;