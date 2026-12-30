import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";

export default function Verify() {
  const { token } = useParams();
  const [message, setMessage] = useState("Verifying...");
  const [ok, setOk] = useState(false);

  useEffect(() => {
    api(`/auth/verify/${token}`)
      .then((data) => {
        setMessage(data.message || "Email verified.");
        setOk(true);
      })
      .catch((err) => setMessage(err.message));
  }, [token]);

  return (
    <div className="panel">
      <h2>Email verification</h2>
      <div className={`box ${ok ? "ok" : "warn"}`}>{message}</div>
      <Link to="/login">Go to login</Link>
    </div>
  );
}