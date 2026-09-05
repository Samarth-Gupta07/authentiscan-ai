import { useEffect, useRef, useState } from "react";
import "./index.css";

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
  const [result, setResult] = useState(null);

  // CAMERA
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState("user");
  const [cameraError, setCameraError] = useState("");

  // FACE
  const [faceImage, setFaceImage] = useState(null);
  const [faceSource, setFaceSource] = useState(null);
  const [faceScanning, setFaceScanning] = useState(false);
  const [faceResult, setFaceResult] = useState(null);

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

    if (file.type.startsWith("image/")) {
      setPreview(URL.createObjectURL(file));
    } else {
      setPreview(null);
    }
  };

  const analyzeDocument = () => {
    if (!selectedFile) {
      alert("Please select a document first.");
      return;
    }

    setAnalyzing(true);
    setResult(null);

    setTimeout(() => {
      setAnalyzing(false);

      setResult({
        status: "VERIFIED",
        confidence: "96.8%",
        message:
          "The document appears to be authentic based on the current verification analysis.",
      });
    }, 2000);
  };

  const resetUpload = () => {
    setSelectedFile(null);
    setPreview(null);
    setResult(null);
    setAnalyzing(false);
  };

  // ================= CAMERA =================

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.stop();
      });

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

      // Stop previous camera
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => {
          track.stop();
        });
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: {
            ideal: facing,
          },
          width: {
            ideal: 1280,
          },
          height: {
            ideal: 720,
          },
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
    const newFacing =
      cameraFacing === "user" ? "environment" : "user";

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

    context.drawImage(
      video,
      0,
      0,
      canvas.width,
      canvas.height
    );

    const imageData = canvas.toDataURL("image/jpeg", 0.9);

    setFaceImage(imageData);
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
    setFaceSource("upload");
    setFaceResult(null);
  };

  // ================= FACE SCAN =================

  const verifyFace = () => {
    if (!faceImage) {
      alert("Please capture or upload a face image first.");
      return;
    }

    setFaceScanning(true);
    setFaceResult(null);

    setTimeout(() => {
      setFaceScanning(false);

      setFaceResult({
        status: "FACE MATCHED",
        confidence: "97.4%",
        message:
          "The face appears to match the identity profile successfully.",
      });
    }, 2500);
  };

  const resetFace = () => {
    stopCamera();

    setFaceImage(null);
    setFaceSource(null);
    setFaceResult(null);
    setFaceScanning(false);
    setCameraError("");
  };

  // Stop camera when leaving Face Verification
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

            <div className="logo-icon">
              A
            </div>

            <div>
              <h2>AuthentiScan</h2>
              <span>AI Verification</span>
            </div>

          </div>


          <div className="auth-header">

            <span className="badge">
              AI POWERED SECURITY
            </span>

            <h1>
              {showSignup
                ? "Create your account"
                : "Welcome back"}
            </h1>

            <p>
              {showSignup
                ? "Create an account to start secure verification."
                : "Login to access your verification dashboard."}
            </p>

          </div>


          <form
            onSubmit={
              showSignup
                ? handleSignup
                : handleLogin
            }
          >

            {showSignup && (
              <div className="input-group">

                <label>Full Name</label>

                <input
                  type="text"
                  placeholder="Enter your name"
                />

              </div>
            )}


            <div className="input-group">

              <label>Email Address</label>

              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) =>
                  setEmail(e.target.value)
                }
              />

            </div>


            <div className="input-group">

              <label>Password</label>

              <input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) =>
                  setPassword(e.target.value)
                }
              />

            </div>


            {!showSignup && (
              <div className="forgot-password">
                Forgot password?
              </div>
            )}


            <button
              type="submit"
              className="auth-btn"
            >
              {showSignup
                ? "Create Account"
                : "Login to Dashboard"}
            </button>

          </form>


          <div className="auth-divider">
            <span>OR</span>
          </div>


          <div className="auth-switch">

            {showSignup
              ? "Already have an account?"
              : "Don't have an account?"}

            <button
              onClick={() =>
                setShowSignup(!showSignup)
              }
            >
              {showSignup
                ? "Login"
                : "Create Account"}
            </button>

          </div>


          <div className="security-note">
            🔒 Your verification data is protected
          </div>

        </div>

      </div>
    );
  }


  // ================= MAIN APP =================

  return (
    <div className="app">

      {/* SIDEBAR */}

      <aside className="sidebar">

        <div className="logo">

          <div className="logo-icon">
            A
          </div>

          <div>
            <h2>AuthentiScan</h2>
            <span>AI Verification</span>
          </div>

        </div>


        <nav className="navigation">

          <button
            className={
              activePage === "dashboard"
                ? "nav-item active"
                : "nav-item"
            }
            onClick={() =>
              setActivePage("dashboard")
            }
          >
            <span>⌂</span>
            Dashboard
          </button>


          <button
            className={
              activePage === "verify"
                ? "nav-item active"
                : "nav-item"
            }
            onClick={() =>
              setActivePage("verify")
            }
          >
            <span>◈</span>
            Verify Document
          </button>


          <button
            className={
              activePage === "face"
                ? "nav-item active"
                : "nav-item"
            }
            onClick={() =>
              setActivePage("face")
            }
          >
            <span>👤</span>
            Face Verification
          </button>


          <button
            className={
              activePage === "history"
                ? "nav-item active"
                : "nav-item"
            }
            onClick={() =>
              setActivePage("history")
            }
          >
            <span>◷</span>
            Verification History
          </button>

        </nav>


        <div className="sidebar-bottom">

          <div className="security-box">

            <div className="security-icon">
              ✓
            </div>

            <div>
              <strong>System Secure</strong>
              <p>AI engine operational</p>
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

            <p>
              AI-powered identity and document verification
            </p>

          </div>


          <div className="profile">

            <div className="profile-avatar">
              A
            </div>

            <div>
              <strong>Verification Admin</strong>
              <span>Administrator</span>
            </div>

          </div>

        </header>


        {/* ================= DASHBOARD ================= */}

        {activePage === "dashboard" && (

          <section className="content">

            <div className="welcome-card">

              <div>

                <span className="badge">
                  AI POWERED
                </span>

                <h2>
                  Secure verification,
                  <br />
                  powered by intelligence.
                </h2>

                <p>
                  Authenticate documents and identities
                  using AI-powered verification technology.
                </p>

                <button
                  className="primary-btn"
                  onClick={() =>
                    setActivePage("verify")
                  }
                >
                  Start Verification →
                </button>

              </div>


              <div className="ai-visual">

                <div className="scan-circle">

                  <div className="scan-inner">
                    AI
                  </div>

                </div>

              </div>

            </div>


            <div className="stats-grid">

              <div className="stat-card">

                <div className="stat-icon blue">
                  ✓
                </div>

                <div>
                  <p>Total Verifications</p>
                  <h3>1,248</h3>
                  <span className="positive">
                    +12.5%
                  </span>
                </div>

              </div>


              <div className="stat-card">

                <div className="stat-icon green">
                  ✓
                </div>

                <div>
                  <p>Verified Documents</p>
                  <h3>1,087</h3>
                  <span className="positive">
                    87.1% success
                  </span>
                </div>

              </div>


              <div className="stat-card">

                <div className="stat-icon orange">
                  !
                </div>

                <div>
                  <p>Flagged Documents</p>
                  <h3>161</h3>
                  <span className="warning">
                    Requires review
                  </span>
                </div>

              </div>


              <div className="stat-card">

                <div className="stat-icon purple">
                  AI
                </div>

                <div>
                  <p>AI Confidence</p>
                  <h3>96.8%</h3>
                  <span className="positive">
                    High accuracy
                  </span>
                </div>

              </div>

            </div>


            <div className="section-header">

              <div>
                <h2>Quick Verification</h2>

                <p>
                  Choose a verification method to continue
                </p>
              </div>

            </div>


            <div className="verification-grid">

              <div className="verification-card">

                <div className="card-icon">
                  📄
                </div>

                <h3>
                  Document Verification
                </h3>

                <p>
                  Upload Aadhaar, PAN, passport or
                  other identity documents for AI analysis.
                </p>

                <button
                  onClick={() =>
                    setActivePage("verify")
                  }
                >
                  Upload Document →
                </button>

              </div>


              <div className="verification-card">

                <div className="card-icon">
                  👤
                </div>

                <h3>
                  Face Verification
                </h3>

                <p>
                  Use your live camera or upload a face
                  image for identity matching.
                </p>

                <button
                  onClick={() =>
                    setActivePage("face")
                  }
                >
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

                <span className="badge">
                  DOCUMENT ANALYSIS
                </span>

                <h2>
                  Upload your document
                </h2>

                <p>
                  Upload an identity document and let
                  AuthentiScan analyze its authenticity using AI.
                </p>

              </div>


              {!selectedFile && !analyzing && (

                <div className="upload-box">

                  <div className="upload-icon">
                    ↑
                  </div>

                  <h3>
                    Drag & drop your document
                  </h3>

                  <p>
                    or click below to browse files
                  </p>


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
                  </small>

                </div>

              )}


              {selectedFile &&
                !analyzing &&
                !result && (

                  <div className="selected-document">

                    <div className="document-preview">

                      {preview ? (

                        <img
                          src={preview}
                          alt="Document Preview"
                        />

                      ) : (

                        <div className="pdf-preview">
                          📄
                        </div>

                      )}

                    </div>


                    <div className="document-details">

                      <span className="file-label">
                        SELECTED DOCUMENT
                      </span>

                      <h3>
                        {selectedFile.name}
                      </h3>

                      <p>
                        File size:{" "}
                        {(selectedFile.size / 1024 / 1024).toFixed(2)}
                        {" "}MB
                      </p>


                      <div className="document-actions">

                        <label className="secondary-btn">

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
                          onClick={analyzeDocument}
                        >
                          Analyze Document →
                        </button>

                      </div>

                    </div>

                  </div>

                )}


              {analyzing && (

                <div className="analysis-loading">

                  <div className="loader"></div>

                  <h3>
                    AI is analyzing your document...
                  </h3>

                  <p>
                    Checking document structure,
                    extracted information and authenticity indicators.
                  </p>

                </div>

              )}


              {result && (

                <div className="result-card">

                  <div className="result-icon">
                    ✓
                  </div>

                  <div className="result-content">

                    <span className="result-label">
                      VERIFICATION RESULT
                    </span>

                    <h2>
                      {result.status}
                    </h2>

                    <p>
                      {result.message}
                    </p>


                    <div className="confidence">

                      <div>

                        <span>
                          AI Confidence
                        </span>

                        <strong>
                          {result.confidence}
                        </strong>

                      </div>


                      <div className="confidence-bar">

                        <div
                          className="confidence-fill"
                          style={{
                            width: result.confidence,
                          }}
                        ></div>

                      </div>

                    </div>


                    <button
                      className="new-verification-btn"
                      onClick={resetUpload}
                    >
                      Verify Another Document
                    </button>

                  </div>

                </div>

              )}


              <div className="analysis-info">

                <div>
                  <span>✓</span>
                  OCR Data Extraction
                </div>

                <div>
                  <span>✓</span>
                  Document Authenticity
                </div>

                <div>
                  <span>✓</span>
                  Tampering Detection
                </div>

                <div>
                  <span>✓</span>
                  AI Confidence Score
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

                <span className="badge">
                  BIOMETRIC VERIFICATION
                </span>

                <h2>
                  Face Verification
                </h2>

                <p>
                  Use your live camera or upload a face image
                  for identity verification.
                </p>

              </div>


              {/* CAMERA ERROR */}

              {cameraError && (

                <div className="camera-error">
                  ⚠️ {cameraError}
                </div>

              )}


              {/* CAMERA VIEW */}

              {cameraActive &&
                !faceImage &&
                !faceScanning && (

                  <div className="camera-section">

                    <div className="camera-preview">

                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                      />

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

                      {cameraFacing === "user"
                        ? "Front Camera"
                        : "Back Camera"}

                    </div>


                    <div className="camera-actions">

                      <button
                        className="secondary-btn"
                        onClick={switchCamera}
                      >
                        🔄 Switch Camera
                      </button>


                      <button
                        className="primary-btn"
                        onClick={captureFace}
                      >
                        📸 Capture & Continue
                      </button>

                    </div>

                  </div>

                )}


              {/* START CAMERA + UPLOAD */}

              {!cameraActive &&
                !faceImage &&
                !faceScanning &&
                !faceResult && (

                  <div className="face-options">

                    <div className="face-option-card">

                      <div className="option-icon">
                        📷
                      </div>

                      <h3>
                        Use Live Camera
                      </h3>

                      <p>
                        Open your device camera and capture
                        a live face image.
                      </p>

                      <button
                        className="primary-btn"
                        onClick={() =>
                          startCamera("user")
                        }
                      >
                        Start Front Camera
                      </button>

                    </div>


                    <div className="face-option-card">

                      <div className="option-icon">
                        🖼️
                      </div>

                      <h3>
                        Upload Image
                      </h3>

                      <p>
                        Upload a clear JPG, JPEG or PNG
                        face image.
                      </p>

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


              {/* CAPTURED / UPLOADED IMAGE */}

              {faceImage &&
                !faceScanning &&
                !faceResult && (

                  <div className="face-preview-card">

                    <div className="face-image-wrapper">

                      <img
                        src={faceImage}
                        alt="Face Preview"
                      />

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

                      <h3>
                        Face image ready
                      </h3>

                      <p>
                        Your image is ready for biometric
                        verification analysis.
                      </p>


                      <div className="face-actions">

                        <button
                          className="secondary-btn"
                          onClick={resetFace}
                        >
                          Retake / Change
                        </button>


                        <button
                          className="primary-btn"
                          onClick={verifyFace}
                        >
                          Start Face Verification →
                        </button>

                      </div>

                    </div>

                  </div>

                )}


              {/* SCANNING */}

              {faceScanning && (

                <div className="face-scanning">

                  <div className="scan-frame">

                    <img
                      src={faceImage}
                      alt="Face Scanning"
                    />

                    <div className="scan-line"></div>

                    <div className="face-corner top-left"></div>
                    <div className="face-corner top-right"></div>
                    <div className="face-corner bottom-left"></div>
                    <div className="face-corner bottom-right"></div>

                  </div>


                  <div className="scanning-text">

                    <div className="loader"></div>

                    <h3>
                      Analyzing facial features...
                    </h3>

                    <p>
                      Detecting face landmarks and comparing
                      identity characteristics.
                    </p>

                  </div>

                </div>

              )}


              {/* RESULT */}

              {faceResult && (

                <div className="face-result-card">

                  <div className="face-result-icon">
                    ✓
                  </div>


                  <div className="face-result-content">

                    <span className="result-label">
                      FACE VERIFICATION RESULT
                    </span>

                    <h2>
                      {faceResult.status}
                    </h2>

                    <p>
                      {faceResult.message}
                    </p>


                    <div className="face-confidence">

                      <div className="confidence-number">
                        {faceResult.confidence}
                      </div>

                      <div>

                        <strong>
                          Match Confidence
                        </strong>

                        <p>
                          High confidence biometric match
                        </p>

                      </div>

                    </div>


                    <button
                      className="new-verification-btn"
                      onClick={resetFace}
                    >
                      Perform Another Face Check
                    </button>

                  </div>

                </div>

              )}


              {/* FEATURES */}

              <div className="face-features">

                <div>
                  <span>✓</span>
                  Face Detection
                </div>

                <div>
                  <span>✓</span>
                  Facial Landmark Analysis
                </div>

                <div>
                  <span>✓</span>
                  Identity Matching
                </div>

                <div>
                  <span>✓</span>
                  Confidence Scoring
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

                  <h2>
                    Verification History
                  </h2>

                  <p>
                    Recent document and face verification activities
                  </p>

                </div>

              </div>


              <div className="table">

                <div className="table-row table-heading">

                  <span>Document</span>
                  <span>Type</span>
                  <span>Date</span>
                  <span>Confidence</span>
                  <span>Status</span>

                </div>


                <div className="table-row">

                  <span>Aadhaar Card</span>
                  <span>Identity</span>
                  <span>04 Sep 2026</span>
                  <span>98.4%</span>

                  <span className="status verified">
                    Verified
                  </span>

                </div>


                <div className="table-row">

                  <span>PAN Card</span>
                  <span>Identity</span>
                  <span>04 Sep 2026</span>
                  <span>96.7%</span>

                  <span className="status verified">
                    Verified
                  </span>

                </div>


                <div className="table-row">

                  <span>Face Match</span>
                  <span>Biometric</span>
                  <span>04 Sep 2026</span>
                  <span>97.4%</span>

                  <span className="status verified">
                    Verified
                  </span>

                </div>


                <div className="table-row">

                  <span>Passport</span>
                  <span>Travel</span>
                  <span>03 Sep 2026</span>
                  <span>71.2%</span>

                  <span className="status review">
                    Review
                  </span>

                </div>

              </div>

            </div>

          </section>

        )}

      </main>

    </div>
  );
}

export default App;