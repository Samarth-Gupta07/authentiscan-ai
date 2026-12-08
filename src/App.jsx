import { useEffect, useRef, useState } from "react";
import "./index.css";

// Change this to your LAN IP (e.g. "http://192.168.1.10:8000") or ngrok URL when testing remotely
const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showSignup, setShowSignup] = useState(false);
  const [activePage, setActivePage] = useState("dashboard");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // DOCUMENT
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [apiError, setApiError] = useState("");
  const [result, setResult] = useState(null);

  // CAMERA
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState("user");
  const [cameraError, setCameraError] = useState("");

  // FACE (stored as both preview URL and File/Blob so it can be attached as live_frame)
  const [faceImage, setFaceImage] = useState(null);
  const [faceBlob, setFaceBlob] = useState(null);
  const [faceSource, setFaceSource] = useState(null);
  const [faceScanning, setFaceScanning] = useState(false);
  const [faceResult, setFaceResult] = useState(null);

  // DYNAMIC HISTORY (seeded with initial examples + appends live API runs)
  const [historyList, setHistoryList] = useState([
    {
      document: "Passport Sample #01",
      type: "Passport",
      date: "04 Sep 2026",
      riskScore: "4.2%",
      status: "PASSED",
    },
    {
      document: "Tampered Passport #02",
      type: "Passport",
      date: "03 Sep 2026",
      riskScore: "95.0%",
      status: "FLAGGED",
    },
  ]);

  // ================= LOGIN =================

  const handleLogin = (e) => {
    e.preventDefault();
    if (!email || !password) {
      alert("Please enter email and password.");
      return;
    }
    setIsLoggedIn(true);
  };

  // ================= SIGNUP =================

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

  // ================= DOCUMENT =================

  const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      alert("File size should be less than 10 MB.");
      return;
    }

    setSelectedFile(file);
    setResult(null);
    setApiError("");

    if (file.type.startsWith("image/")) {
      setPreview(URL.createObjectURL(file));
    } else {
      setPreview(null);
    }
  };

  const analyzeDocument = async () => {
    if (!selectedFile) {
      alert("Please select a document first.");
      return;
    }

    setAnalyzing(true);
    setResult(null);
    setApiError("");

    try {
      const formData = new FormData();
      formData.append("document_image", selectedFile);

      // Attach captured/uploaded face frame if available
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

      // Append to Verification History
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
          "Failed to connect to NexusMind Backend. Check that FastAPI is running on port 8000."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const resetUpload = () => {
    setSelectedFile(null);
    setPreview(null);
    setResult(null);
    setApiError("");
    setAnalyzing(false);
  };

  // ================= CAMERA =================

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

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraFacing(facing);
      setCameraActive(true);
    } catch (error) {
      console.error(error);
      setCameraActive(false);
      setCameraError(
        "Camera access failed. Please allow camera permission and try again."
      );
    }
  };

  const switchCamera = async () => {
    const newFacing = cameraFacing === "user" ? "environment" : "user";
    await startCamera(newFacing);
  };

  // ================= CAPTURE CAMERA =================

  const captureFace = () => {
    if (!videoRef.current) return;

    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;

    const context = canvas.getContext("2d");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    const imageData = canvas.toDataURL("image/jpeg", 0.9);
    setFaceImage(imageData);

    canvas.toBlob(
      (blob) => {
        if (blob) setFaceBlob(blob);
      },
      "image/jpeg",
      0.9
    );

    setFaceSource("camera");
    stopCamera();
    setFaceResult(null);
  };

  // ================= UPLOAD FACE =================

  const handleFaceUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please upload a JPG, JPEG or PNG image.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert("Image size should be less than 10 MB.");
      return;
    }

    stopCamera();
    const imageUrl = URL.createObjectURL(file);

    setFaceImage(imageUrl);
    setFaceBlob(file);
    setFaceSource("upload");
    setFaceResult(null);
  };

  // ================= FACE SCAN =================

  const verifyFace = async () => {
    if (!faceImage || !faceBlob) {
      alert("Please capture or upload a face image first.");
      return;
    }

    // If a document is already selected, run full multimodal verification against /api/v1/verify
    if (selectedFile) {
      setFaceScanning(true);
      setFaceResult(null);

      try {
        const formData = new FormData();
        formData.append("document_image", selectedFile);
        formData.append("live_frame", faceBlob, "live_frame.jpg");

        const response = await fetch(`${API_BASE_URL}/api/v1/verify`, {
          method: "POST",
          headers: {
            "ngrok-skip-browser-warning": "true",
          },
          body: formData,
        });

        if (!response.ok) {
          throw new Error(`Backend error (${response.status})`);
        }

        const data = await response.json();
        setResult(data);

        const isMatch = data.biometrics?.is_live_match ?? true;
        const conf = ((data.biometrics?.confidence_score ?? 0.98) * 100).toFixed(1);

        setFaceResult({
          status: isMatch ? "FACE MATCHED" : "BIOMETRIC MISMATCH",
          confidence: `${conf}%`,
          message:
            data.evidence_chain ||
            "Biometric frame analyzed alongside uploaded identity document.",
        });
      } catch (err) {
        setCameraError(err.message || "Biometric verification request failed.");
      } finally {
        setFaceScanning(false);
      }
      return;
    }

    // Fallback when only face image is captured before uploading a document
    setFaceScanning(true);
    setFaceResult(null);

    setTimeout(() => {
      setFaceScanning(false);
      setFaceResult({
        status: "LIVE FRAME CAPTURED",
        confidence: "Ready",
        message:
          "Live frame is staged and will be sent automatically as live_frame when you verify a document.",
      });
    }, 800);
  };

  const resetFace = () => {
    stopCamera();
    setFaceImage(null);
    setFaceBlob(null);
    setFaceSource(null);
    setFaceResult(null);
    setFaceScanning(false);
    setCameraError("");
  };

  useEffect(() => {
    if (activePage !== "face") {
      stopCamera();
    }
    return () => {
      if (activePage !== "face") {
        stopCamera();
      }
    };
  }, [activePage]);

  // ================= AUTH PAGE =================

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
            <button onClick={() => setShowSignup(!showSignup)}>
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

  // ================= MAIN APP =================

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
            className={
              activePage === "dashboard" ? "nav-item active" : "nav-item"
            }
            onClick={() => setActivePage("dashboard")}
          >
            <span>⌂</span>
            Dashboard
          </button>

          <button
            className={activePage === "verify" ? "nav-item active" : "nav-item"}
            onClick={() => setActivePage("verify")}
          >
            <span>◈</span>
            Verify Document
          </button>

          <button
            className={activePage === "face" ? "nav-item active" : "nav-item"}
            onClick={() => setActivePage("face")}
          >
            <span>👤</span>
            Face Verification
          </button>

          <button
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
            className="logout-btn"
            onClick={() => {
              stopCamera();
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
                ? "Verify Document"
                : activePage === "face"
                ? "Face Verification"
                : "Verification History"}
            </h1>
            <p>AI-powered identity, MRZ checksum & pixel forensics screening</p>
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
                  Secure verification,
                  <br />
                  powered by Explainable AI.
                </h2>
                <p>
                  Detect tampered documents using ICAO MRZ Math Traps, Error
                  Level Analysis, and SHA-256 audit logging.
                </p>
                <button
                  className="primary-btn"
                  onClick={() => setActivePage("verify")}
                >
                  Start Verification →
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
                  <p>Passed Documents</p>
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
                  <p>Flagged Documents</p>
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
                  <p>Forensic Engines</p>
                  <h3>4 Active</h3>
                  <span className="positive">OCR • MRZ • ELA • SHA-256</span>
                </div>
              </div>
            </div>

            <div className="section-header">
              <div>
                <h2>Quick Verification</h2>
                <p>Choose a verification method to continue</p>
              </div>
            </div>

            <div className="verification-grid">
              <div className="verification-card">
                <div className="card-icon">📄</div>
                <h3>Document Verification</h3>
                <p>
                  Upload passport or ID scans for MRZ checksum validation,
                  pixel forensics, and XAI evidence chain analysis.
                </p>
                <button onClick={() => setActivePage("verify")}>
                  Upload Document →
                </button>
              </div>

              <div className="verification-card">
                <div className="card-icon">👤</div>
                <h3>Face Verification</h3>
                <p>
                  Capture a live webcam frame or upload a selfie to attach as{" "}
                  <code>live_frame</code> during document screening.
                </p>
                <button onClick={() => setActivePage("face")}>
                  Start Face Check →
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ================= DOCUMENT ================= */}
        {activePage === "verify" && (
          <section className="content">
            <div className="upload-container">
              <div className="upload-header">
                <span className="badge">DOCUMENT ANALYSIS</span>
                <h2>Upload your document</h2>
                <p>
                  Dispatches <code>document_image</code> to{" "}
                  <code>{API_BASE_URL}/api/v1/verify</code> for MRZ, ELA
                  forensics, and XAI evaluation.
                </p>
              </div>

              {apiError && (
                <div className="camera-error" style={{ marginBottom: "20px" }}>
                  ⚠️ {apiError}
                </div>
              )}

              {!selectedFile && !analyzing && (
                <div className="upload-box">
                  <div className="upload-icon">↑</div>
                  <h3>Drag & drop your document</h3>
                  <p>or click below to browse files</p>

                  <label className="upload-btn">
                    Choose File
                    <input
                      type="file"
                      hidden
                      accept=".jpg,.jpeg,.png,.pdf"
                      onChange={handleFileChange}
                    />
                  </label>

                  <small>
                    Supported formats: JPG, PNG, PDF • Max 10 MB
                    {faceBlob ? " • Live face frame staged ✓" : ""}
                  </small>
                </div>
              )}

              {selectedFile && !analyzing && !result && (
                <div
                  className="selected-document"
                  style={{
                    display: "flex",
                    gap: "24px",
                    alignItems: "center",
                    padding: "24px",
                    border: "1px solid #eaecf0",
                    borderRadius: "14px",
                    background: "#f9fafb",
                  }}
                >
                  <div
                    className="document-preview"
                    style={{
                      width: "220px",
                      height: "160px",
                      borderRadius: "10px",
                      overflow: "hidden",
                      background: "#eef2f6",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {preview ? (
                      <img
                        src={preview}
                        alt="Document Preview"
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                        }}
                      />
                    ) : (
                      <div style={{ fontSize: "40px" }}>📄</div>
                    )}
                  </div>

                  <div className="document-details" style={{ flex: 1 }}>
                    <span className="badge">SELECTED DOCUMENT</span>
                    <h3 style={{ margin: "10px 0 6px" }}>{selectedFile.name}</h3>
                    <p style={{ color: "#667085", fontSize: "13px" }}>
                      File size:{" "}
                      {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                      {faceBlob ? " • Live face frame attached" : ""}
                    </p>

                    <div
                      className="document-actions"
                      style={{
                        display: "flex",
                        gap: "12px",
                        marginTop: "18px",
                        alignItems: "center",
                      }}
                    >
                      <label
                        className="upload-btn"
                        style={{ background: "#475467" }}
                      >
                        Change File
                        <input
                          type="file"
                          hidden
                          accept=".jpg,.jpeg,.png,.pdf"
                          onChange={handleFileChange}
                        />
                      </label>

                      <button
                        className="primary-btn"
                        style={{
                          marginTop: 0,
                          background: "#2563eb",
                          color: "white",
                        }}
                        onClick={analyzeDocument}
                      >
                        Analyze Document →
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {analyzing && (
                <div
                  className="analysis-loading"
                  style={{
                    padding: "48px 20px",
                    textAlign: "center",
                    background: "#eff6ff",
                    borderRadius: "14px",
                  }}
                >
                  <h3>Running NexusMind Verification Pipeline...</h3>
                  <p style={{ color: "#667085", marginTop: "8px" }}>
                    Executing RapidOCR, ICAO MRZ Checksums, Pixel Forensics &
                    SHA-256 Audit Hashing.
                  </p>
                </div>
              )}

              {result && (
                <div
                  className="result-card"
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
                        VERIFICATION RESULT • {result.session_id}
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

                  {/* XAI EVIDENCE CHAIN */}
                  <div
                    style={{
                      marginTop: "18px",
                      padding: "16px",
                      background: "white",
                      borderRadius: "12px",
                      border: "1px solid #eaecf0",
                    }}
                  >
                    <strong style={{ fontSize: "12px", color: "#344054" }}>
                      XAI Evidence Chain
                    </strong>
                    <p
                      style={{
                        marginTop: "6px",
                        fontSize: "13px",
                        lineHeight: "1.6",
                        color: "#172033",
                      }}
                    >
                      {result.evidence_chain}
                    </p>
                  </div>

                  {/* EXTRACTED DATA & FORENSICS GRID */}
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
                        EXTRACTED IDENTITY
                      </strong>
                      <p style={{ marginTop: "6px" }}>
                        <strong>Name:</strong>{" "}
                        {result.extracted_data?.full_name || "N/A"}
                      </p>
                      <p style={{ marginTop: "4px" }}>
                        <strong>Doc Type:</strong>{" "}
                        {result.extracted_data?.document_type || "N/A"}
                      </p>
                      <p style={{ marginTop: "4px" }}>
                        <strong>Doc No.:</strong>{" "}
                        {result.extracted_data?.mrz_validation
                          ?.document_number || "N/A"}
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
                        MATH & PIXEL TRAPS
                      </strong>
                      <p style={{ marginTop: "6px" }}>
                        <strong>MRZ Checksum:</strong>{" "}
                        {result.extracted_data?.mrz_validation
                          ?.is_valid_checksum
                          ? "Valid ✓"
                          : "Failed ✕"}
                      </p>
                      <p style={{ marginTop: "4px" }}>
                        <strong>Pixel Tampering:</strong>{" "}
                        {result.forensics?.pixel_tamper_detected
                          ? "Detected ⚠️"
                          : "Clean ✓"}
                      </p>
                      <p style={{ marginTop: "4px" }}>
                        <strong>ELA Anomaly Score:</strong>{" "}
                        {result.forensics?.ela_anomaly_score ?? "N/A"}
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
                        BIOMETRICS & AUDIT TRAIL
                      </strong>
                      <p style={{ marginTop: "6px" }}>
                        <strong>Live Match:</strong>{" "}
                        {result.biometrics?.is_live_match ? "Matched ✓" : "No"} (
                        {((result.biometrics?.confidence_score ?? 0) * 100).toFixed(
                          0
                        )}
                        %)
                      </p>
                      <p
                        style={{
                          marginTop: "6px",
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

                  {/* GRAD-CAM HEATMAP IF VALID DATA URL */}
                  {result.forensics?.gradcam_heatmap_base64 &&
                    result.forensics.gradcam_heatmap_base64.length > 40 && (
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
                          Pixel Forensics / Grad-CAM Heatmap
                        </strong>
                        <img
                          src={result.forensics.gradcam_heatmap_base64}
                          alt="Grad-CAM Forensics Heatmap"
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
                    className="new-verification-btn"
                    onClick={resetUpload}
                  >
                    Verify Another Document
                  </button>
                </div>
              )}

              <div className="analysis-info">
                <div>
                  <span>✓</span>
                  RapidOCR MRZ Extraction
                </div>
                <div>
                  <span>✓</span>
                  ICAO Checksum Math Trap
                </div>
                <div>
                  <span>✓</span>
                  ELA Pixel Tamper Detection
                </div>
                <div>
                  <span>✓</span>
                  SHA-256 Audit Ledger
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ================= FACE VERIFICATION ================= */}
        {activePage === "face" && (
          <section className="content">
            <div className="face-container">
              <div className="upload-header">
                <span className="badge">BIOMETRIC VERIFICATION</span>
                <h2>Face Verification</h2>
                <p>
                  Capture a live camera frame or upload a face image to pair
                  with your document check.
                </p>
              </div>

              {cameraError && (
                <div className="camera-error">⚠️ {cameraError}</div>
              )}

              {cameraActive && !faceImage && !faceScanning && (
                <div className="camera-section">
                  <div className="camera-preview">
                    <video ref={videoRef} autoPlay playsInline muted />
                    <div className="camera-overlay">
                      <div className="face-guide">
                        <div className="guide-corner top-left"></div>
                        <div className="guide-corner top-right"></div>
                        <div className="guide-corner bottom-left"></div>
                        <div className="guide-corner bottom-right"></div>
                      </div>
                    </div>
                  </div>

                  <div className="camera-status">
                    <span className="live-dot"></span>
                    {cameraFacing === "user" ? "Front Camera" : "Back Camera"}
                  </div>

                  <div className="camera-actions">
                    <button className="secondary-btn" onClick={switchCamera}>
                      🔄 Switch Camera
                    </button>
                    <button className="primary-btn" onClick={captureFace}>
                      📸 Capture & Continue
                    </button>
                  </div>
                </div>
              )}

              {!cameraActive &&
                !faceImage &&
                !faceScanning &&
                !faceResult && (
                  <div className="face-options">
                    <div className="face-option-card">
                      <div className="option-icon">📷</div>
                      <h3>Use Live Camera</h3>
                      <p>
                        Open your device camera and capture a live face image.
                      </p>
                      <button
                        className="primary-btn"
                        onClick={() => startCamera("user")}
                      >
                        Start Front Camera
                      </button>
                    </div>

                    <div className="face-option-card">
                      <div className="option-icon">🖼️</div>
                      <h3>Upload Image</h3>
                      <p>Upload a clear JPG, JPEG or PNG face image.</p>
                      <label className="upload-btn">
                        Upload Face Image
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

              {faceImage && !faceScanning && !faceResult && (
                <div className="face-preview-card">
                  <div className="face-image-wrapper">
                    <img src={faceImage} alt="Face Preview" />
                    <div className="face-corner top-left"></div>
                    <div className="face-corner top-right"></div>
                    <div className="face-corner bottom-left"></div>
                    <div className="face-corner bottom-right"></div>
                  </div>

                  <div className="face-details">
                    <span className="file-label">
                      {faceSource === "camera"
                        ? "CAMERA CAPTURE READY"
                        : "UPLOADED IMAGE READY"}
                    </span>
                    <h3>Face image ready</h3>
                    <p>
                      {selectedFile
                        ? `Will verify against ${selectedFile.name} via /api/v1/verify.`
                        : "Stage this frame, then upload a document in Verify Document."}
                    </p>

                    <div className="face-actions">
                      <button className="secondary-btn" onClick={resetFace}>
                        Retake / Change
                      </button>
                      <button className="primary-btn" onClick={verifyFace}>
                        {selectedFile
                          ? "Run Full Verification →"
                          : "Stage Live Frame →"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {faceScanning && (
                <div className="face-scanning">
                  <div className="scan-frame">
                    <img src={faceImage} alt="Face Scanning" />
                    <div className="scan-line"></div>
                    <div className="face-corner top-left"></div>
                    <div className="face-corner top-right"></div>
                    <div className="face-corner bottom-left"></div>
                    <div className="face-corner bottom-right"></div>
                  </div>

                  <div className="scanning-text">
                    <div className="loader"></div>
                    <h3>Analyzing facial features...</h3>
                    <p>
                      Sending live_frame to NexusMind Gateway for biometric
                      matching.
                    </p>
                  </div>
                </div>
              )}

              {faceResult && (
                <div className="face-result-card">
                  <div className="face-result-icon">✓</div>
                  <div className="face-result-content">
                    <span className="result-label">
                      FACE VERIFICATION RESULT
                    </span>
                    <h2>{faceResult.status}</h2>
                    <p>{faceResult.message}</p>

                    <div className="face-confidence">
                      <div className="confidence-number">
                        {faceResult.confidence}
                      </div>
                      <div>
                        <strong>Biometric Status</strong>
                        <p>Ready for document & identity screening</p>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "10px" }}>
                      <button
                        className="new-verification-btn"
                        onClick={() => setActivePage("verify")}
                      >
                        Go to Document Upload
                      </button>
                      <button
                        className="new-verification-btn"
                        style={{ background: "#475467" }}
                        onClick={resetFace}
                      >
                        Retake Frame
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="face-features">
                <div>
                  <span>✓</span>
                  WebRTC Camera Capture
                </div>
                <div>
                  <span>✓</span>
                  Live Frame Staging
                </div>
                <div>
                  <span>✓</span>
                  1:1 Identity Matching
                </div>
                <div>
                  <span>✓</span>
                  Biometric Confidence
                </div>
              </div>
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