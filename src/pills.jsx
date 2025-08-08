import React, { useEffect, useRef, useState } from 'react';

function Pills({ value, onChange }) {
    // Always ensure 4 elements
    const getValues = (val) => {
        const arr = (val || "").split('-');
        while (arr.length < 4) arr.push("");
        return arr.slice(0, 4);
    };

    const [localValues, setLocalValues] = useState(getValues(value));
    const inputRefs = useRef([null, null, null, null]); // Fixed length

    useEffect(() => {
        setLocalValues(getValues(value));
    }, [value]);

    const handleInput = (idx, val) => {
        const cleanVal = val.replace(/[^0-9]/g, '').slice(0, 1);
        const newValues = [...localValues];
        newValues[idx] = cleanVal;
        setLocalValues(newValues);

        if (cleanVal && idx < 3) {
            setTimeout(() => {
                inputRefs.current[idx + 1]?.focus();
            }, 0);
        }
    };

    const handleBlur = () => {
        const hasValues = localValues.some(v => v && v !== '');
        if (hasValues) {
            onChange(localValues.join('-'));
        } else {
            onChange('');
        }
    };

    return (
        <div className="maen-pills">
            {['0', '0', '0', '0'].map((label, idx) => (
                <input
                    key={label}
                    ref={el => { inputRefs.current[idx] = el; }}
                    value={localValues[idx] || ''}
                    placeholder={label}
                    onChange={e => handleInput(idx, e.target.value)}
                    onBlur={handleBlur}
                    className="maen-pill-input"
                    maxLength={1}
                    inputMode="numeric"
                />
            ))}
        </div>
    );
}

export default Pills;
