import React, { useState, useRef, useEffect } from "react";
import "./MedicationsPrescription.css";

const CustomDropdown = ({ options, value, onChange, placeholder = "Select an option" }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef();

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (ref.current && !ref.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="custom-dropdown modern-dropdown" ref={ref} tabIndex={0}>
      <div
        className="modern-input"
        style={{ cursor: "pointer", userSelect: "none" }}
        onClick={() => setOpen((o) => !o)}
      >
        {value || <span style={{ color: "#aaa" }}>{placeholder}</span>}
      </div>
      {open && (
        <div className="additional-instructions-options modern-dropdown-list">
          {options.map((option) => (
            <div
              key={option}
              className="dropdown-option"
              onClick={() => {
                onChange(option);
                setOpen(false);
              }}
            >
              {option}
              {option === value && " ✓"}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CustomDropdown; 