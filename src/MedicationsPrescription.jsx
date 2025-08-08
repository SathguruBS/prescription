import React, { useEffect, useRef, useState, useCallback } from "react";
import "./MedicationsPrescription.css";
import deleteIcon from './assets/delete.svg';
import Select, { components } from 'react-select';
import ReactDOM from 'react-dom';
import Pills from './pills.jsx';

const MEDICATION_FIELDS = [
    {
        api_name: "Medication",
        field_label: "Drug Name"
    },
    {
        api_name: "Duration",
        field_label: "Duration"
    },
    {
        api_name: "Patient Instructions",
        field_label: "Frequency (M-A-E-N)"
    },
    {
        api_name: "Additional_Instruction",
        field_label: "Patient Instructions"
    },
    {
        api_name: "Note",
        field_label: "Additional Notes"
    },
    {
        api_name: "Prescribed_Item_Status",
        field_label: "Prescribed Item Status"
    }
]

// Normalize notes to always be an array of plain strings
const normalizeNotes = (notes) => {
    if (Array.isArray(notes)) {
        // If the first element is a stringified array, parse it
        if (notes.length === 1 && typeof notes[0] === 'string' && notes[0].startsWith('[')) {
            try {
                const parsed = JSON.parse(notes[0]);
                if (Array.isArray(parsed)) return parsed;
            } catch (e) { }
        }
        return notes;
    }
    if (typeof notes === 'string' && notes.startsWith('[')) {
        try {
            const parsed = JSON.parse(notes);
            if (Array.isArray(parsed)) return parsed;
        } catch (e) { }
    }
    return notes ? [notes] : [];
};

const initialPrescriptionRow = {
    medication: "",
    duration: "",
    frequency: "",
    additionalNotes: "",
    patientInstructions: "",
    billableStatus: "",
    note: "",
};

const MedicationsPrescription = () => {
    const [prescriptions, setPrescriptions] = useState([{ ...initialPrescriptionRow }]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [medicationsData, setMedicationsData] = useState([]);
    const [frequencyValues, setFrequencyValues] = useState([]);
    const [additionalInstructionsValues, setAdditionalInstructionsValues] = useState([]);
    const [billableStatusValues, setBillableStatusValues] = useState([]);
    const [patientDetails, setPatientDetails] = useState(null);
    const [visitRecord, setVisitRecord] = useState(null);
    const [showAlert, setShowAlert] = useState(false);
    const [alertMessage, setAlertMessage] = useState('');
    // Add state for deleted IDs
    const [deletedIds, setDeletedIds] = useState([]);
    const [isDirty, setIsDirty] = useState(false);

    // Toast type: 'success', 'info', 'warning'
    const [toastType, setToastType] = useState('success');
    const [toastTitle, setToastTitle] = useState('');
    const [toastDesc, setToastDesc] = useState('');

    // message: string, type: 'success'|'info'|'warning', title: string, desc: string
    const showCustomAlert = (message, type = 'success', title = '', desc = '') => {
        setAlertMessage(message);
        setToastType(type);
        setToastTitle(title || (type === 'success' ? 'Success' : type === 'info' ? 'Info' : 'Warning'));
        setToastDesc(desc);
        setShowAlert(true);
    };


    React.useEffect(() => {
        if (showAlert) {
            const timer = setTimeout(() => setShowAlert(false), 3000);
            return () => clearTimeout(timer);
        }
    }, [showAlert]);

    const addNewMedication = async (medicationName) => {
        try {
            // console.log('Adding new medication:', medicationName);

            const response = await window.ZOHO.CRM.API.insertRecord({
                Entity: "Medications",
                APIData: {
                    Name: medicationName
                },
                Trigger: []
            });

            // console.log('Insert response:', response);

            // Handle different possible response structures
            let recordId = null;

            if (response && response.data) {
                // console.log('Response data structure:', response.data);

                // Check if it's an array (like the insert response shows)
                if (Array.isArray(response.data) && response.data.length > 0) {
                    const firstItem = response.data[0];
                    if (firstItem.details && firstItem.details.id) {
                        recordId = firstItem.details.id;
                    } else if (firstItem.details && firstItem.details.Id) {
                        recordId = firstItem.details.Id;
                    }
                }
                // Try different possible response structures
                else if (response.data.details && response.data.details.id) {
                    recordId = response.data.details.id;
                } else if (response.data.id) {
                    recordId = response.data.id;
                } else if (response.data.details && response.data.details.Id) {
                    recordId = response.data.details.Id;
                } else if (response.data.Id) {
                    recordId = response.data.Id;
                }
            }

            if (recordId) {
                const newMedication = {
                    id: recordId,
                    name: medicationName
                };

                // console.log('Created new medication:', newMedication);

                // Add to local medications data
                setMedicationsData(prev => [...prev, newMedication]);

                // Small delay to ensure state is updated
                await new Promise(resolve => setTimeout(resolve, 100));

                // Re-fetch the medications list from backend to ensure it's up-to-date
                await initializeData();

                // Return the new medication for immediate use
                return newMedication;
            } else {
                console.error('No record ID found in response:', response);
                throw new Error('Failed to create medication record - no ID returned');
            }
        } catch (error) {
            console.error('Error adding new medication:', error);
            console.error('Full error details:', {
                message: error.message,
                response: error.response,
                data: error.data
            });
            throw error;
        }
    };

    const initializeData = useCallback(async () => {
        try {
            const medicationsResponse = await window.ZOHO.CRM.API.getAllRecords({
                Entity: "Medications",
                sort_order: "asc",
            });
            setMedicationsData((medicationsResponse.data || []).map(m => ({ id: m.id, name: m.Name })));

            // Get Medications module field metadata to find the correct field name
            try {
                const medicationsMetaResponse = await window.ZOHO.CRM.META.getFields({ Entity: "Medications" });
                // console.log('Medications module fields:', medicationsMetaResponse.fields);
            } catch (metaError) {
                console.error('Error getting Medications metadata:', metaError);
            }

            const metaResponse = await window.ZOHO.CRM.META.getFields({ Entity: "Prescription_Orders" });
            metaResponse.fields.forEach(field => {
                if (field.field_label === "Frequency") {
                    setFrequencyValues(field.pick_list_values.filter(v => v.actual_value !== "-None-").map(v => ({ frequency: v.actual_value })));
                } else if (field.api_name === "Additional_Instruction") {
                    setAdditionalInstructionsValues(field.pick_list_values.filter(v => v.actual_value !== "-None-").map(v => ({ additionalInstruction: v.actual_value })));
                } else if (field.api_name === "Prescribed_Item_Status") {
                    setBillableStatusValues(field.pick_list_values.map(v => v.actual_value));
                }
            });
        } catch (error) {
            setError(`Initialization failed: ${error.message}`);
        }
    }, []);

    useEffect(() => {
        const onPageLoad = async (payload) => {
            // console.log('onPageLoad called:', payload);
            // Defensive: support both direct and nested data
            const Entity = payload?.Entity || payload?.data?.Entity;
            const EntityId = payload?.EntityId || payload?.data?.EntityId;
            // console.log('Entity:', Entity);
            // console.log('EntityId:', EntityId);
            if (!Entity || !EntityId) {
                console.error('Missing Entity or EntityId!', payload);
                setError('Error: Missing Entity or EntityId. Please open this widget from a valid Patient Visit record.');
                setLoading(false);
                return;
            }
            // Use Entity and EntityId in your logic
            try {
                // Fetch visit and patient details, etc.
                const visitResponse = await window.ZOHO.CRM.API.getRecord({ Entity, RecordID: EntityId });
                // console.log('Visit Response:', visitResponse);
                const visit = visitResponse.data?.[0];
                if (!visit) throw new Error('Visit record not found');
                setVisitRecord(visit);
                const patientId = visit.Patient_ID?.id;
                if (!patientId) throw new Error('Patient ID not found in visit');
                const patientResponse = await window.ZOHO.CRM.API.getRecord({ Entity: 'Patient', RecordID: patientId });
                const patient = patientResponse.data?.[0];
                if (!patient) throw new Error('Patient record not found');
                setPatientDetails(patient);
                await fetchExistingPrescriptions(visit.id);
                await initializeData();
            } catch (err) {
                setError(err.message || 'Failed to load visit/patient');
            }
            setLoading(false);
        };
        if (window.ZOHO && window.ZOHO.embeddedApp) {
            window.ZOHO.embeddedApp.on('PageLoad', onPageLoad);
            window.ZOHO.embeddedApp.init();
        } else {
            setError('ZOHO SDK not available');
            setLoading(false);
        }
    }, [initializeData]);


    const addRow = () => {
        setPrescriptions(prev => [...prev, { ...initialPrescriptionRow }]);
        setIsDirty(true);
    };

    const removeRow = (index) => {
        setIsDirty(true);
        setPrescriptions(prev => {
            const row = prev[index];
            if (row.id) setDeletedIds(ids => [...ids, row.id]);
            if (prev.length > 1) {
                return prev.filter((_, i) => i !== index);
            } else {
                return [{ ...initialPrescriptionRow }];
            }
        });
    };

    const handleRowChange = (index, field, value) => {
        // console.log('🔄 handleRowChange called:', { index, field, value });
        setPrescriptions(prev => {
            const updated = [...prev];
            updated[index] = { ...updated[index], [field]: value };
            setIsDirty(true);
            return updated;
        });
    };

    const handleSave = async () => {
        setLoading(true);
        setError(null);
        try {
            // 1. Delete removed records
            for (const id of deletedIds) {
                await window.ZOHO.CRM.API.deleteRecord({
                    Entity: "Prescription_Orders",
                    RecordID: id
                });
            }
            setDeletedIds([]); // Clear after deletion

            // 2. Save/update as before
            for (const prescription of prescriptions) {
                if (!prescription.medication) continue;

                // console.log('Saving prescription:', prescription);
                // console.log('Current medicationsData:', medicationsData);

                // Check if medication is a custom input (string) or from dropdown (ID)
                const isCustomMedication = typeof prescription.medication === 'string' && !medicationsData.find(m => m.id === prescription.medication);
                const selectedMedication = isCustomMedication ? null : medicationsData.find(m => m.id === prescription.medication);

                // console.log('isCustomMedication:', isCustomMedication);
                // console.log('selectedMedication:', selectedMedication);

                const apiData = {
                    Medication: selectedMedication ? { id: selectedMedication.id, name: selectedMedication.name } : null,
                    Custom_Medication_Name: isCustomMedication ? prescription.medication : null,
                    Duration: prescription.duration,
                    Frequency: prescription.frequency,
                    Additional_Instruction: prescription.additionalNotes || null,
                    Patient_Instructions: prescription.patientInstructions,
                    Prescribed_Item_Status: prescription.billableStatus,
                    Note: prescription.note || "",
                    Patient_ID: patientDetails ? { id: patientDetails.id, name: patientDetails.name } : null,
                    Visit_ID: visitRecord ? { id: visitRecord.id, name: visitRecord.Name } : null,
                };

                // console.log('API Data to save:', apiData);

                if (prescription.id) {
                    // Update existing record
                    const updateResponse = await window.ZOHO.CRM.API.updateRecord({
                        Entity: "Prescription_Orders",
                        APIData: { ...apiData, id: prescription.id },
                        Trigger: []
                    });
                    // console.log('Update response:', updateResponse);
                } else {
                    // Insert new record
                    const insertResponse = await window.ZOHO.CRM.API.insertRecord({
                        Entity: "Prescription_Orders",
                        APIData: apiData,
                        Trigger: []
                    });
                    // console.log('Insert response:', insertResponse);
                }
            }
            // After saving, fetch the latest prescriptions from backend
            await fetchExistingPrescriptions(visitRecord.id);
            setIsDirty(false); // Hide Save button after successful save
            showCustomAlert("Prescriptions saved successfully!", "success");
            $Client.close();
        } catch (err) {
            console.error('Save error:', err);
            setError(`Save failed: ${err.message}`);
        }
        setLoading(false);
    };

    const fetchExistingPrescriptions = async (visitId) => {
        try {
            const response = await window.ZOHO.CRM.API.getRelatedRecords({
                Entity: "Patient_Visits1", // use your actual module API name
                RecordID: visitId,
                RelatedList: "Prescription_Orders", // make sure this matches related list name
            });

            if (response && response.data) {
                const fetchedPrescriptions = response.data.map(record => {
                    // Handle both regular medications and custom medication names
                    let medicationValue = "";
                    if (record.Medication?.id) {
                        medicationValue = record.Medication.id;
                    } else if (record.Custom_Medication_Name) {
                        medicationValue = record.Custom_Medication_Name;
                    }

                    return {
                        id: record.id, // <-- store backend record id
                        medication: medicationValue,
                        duration: record.Duration || "",
                        frequency: record.Frequency || "",
                        additionalNotes: normalizeNotes(record.Additional_Instruction),
                        patientInstructions: record.Patient_Instructions || "",
                        billableStatus: record.Prescribed_Item_Status || "Billable",
                        note: record.Note || "",
                    };
                });
                setPrescriptions(fetchedPrescriptions);
            }
        } catch (err) {
            console.error("Error fetching prescriptions:", err.message);
            setError("Failed to load saved prescriptions");
        }
    };

    // Custom MultiSelect component for Additional Instructions
    function CustomMultiSelect({ options, value, onChange, placeholder, allowCustomInput = false }) {
        const [dropdownOpen, setDropdownOpen] = React.useState(false);
        const [openUpward, setOpenUpward] = React.useState(false);
        const [inputValue, setInputValue] = React.useState("");
        const [isTyping, setIsTyping] = React.useState(false);
        const containerRef = React.useRef(null);
        const inputRef = React.useRef(null);

        const handleDropdownOpen = () => {
            setDropdownOpen(true);
            setIsTyping(false);
            setInputValue("");
            setTimeout(() => {
                if (containerRef.current) {
                    const rect = containerRef.current.getBoundingClientRect();
                    const spaceBelow = window.innerHeight - rect.bottom;
                    const spaceAbove = rect.top;
                    const dropdownHeight = 200;
                    setOpenUpward(spaceBelow < dropdownHeight && spaceAbove > dropdownHeight);
                }
                // Focus the input when dropdown opens
                if (inputRef.current) {
                    inputRef.current.focus();
                }
            }, 0);
        };

        React.useEffect(() => {
            if (!dropdownOpen) return;
            function handleClickOutside(event) {
                if (containerRef.current && !containerRef.current.contains(event.target)) {
                    const isDropdownOption = event.target.closest('.options-list');
                    if (!isDropdownOption) {
                        setDropdownOpen(false);
                        setIsTyping(false);
                        // If custom input is allowed and user was typing, add the input value
                        if (allowCustomInput && inputValue.trim()) {
                            const newValue = [...normalizeNotes(value), inputValue.trim()];
                            onChange(newValue);
                        }
                        setInputValue("");
                    }
                }
            }
            document.addEventListener('mousedown', handleClickOutside);
            return () => document.removeEventListener('mousedown', handleClickOutside);
        }, [dropdownOpen, inputValue, allowCustomInput, onChange, value]);

        const handleInputChange = (e) => {
            const newValue = e.target.value;
            setInputValue(newValue);
            setIsTyping(true);
            setDropdownOpen(true);
        };

        const handleInputKeyDown = (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                if (allowCustomInput && inputValue.trim()) {
                    const newValue = [...normalizeNotes(value), inputValue.trim()];
                    onChange(newValue);
                }
                setDropdownOpen(false);
                setIsTyping(false);
                setInputValue("");
            } else if (e.key === 'Escape') {
                setDropdownOpen(false);
                setIsTyping(false);
                setInputValue("");
            }
        };

        const handleRemove = (item) => {
            onChange(value.filter(v => v !== item));
        };

        const handleSelect = (item) => {
            const selectedValue = item && typeof item === 'object' && item.additionalInstruction !== undefined ? item.additionalInstruction : item;
            if (!normalizeNotes(value).includes(selectedValue)) {
                onChange([...normalizeNotes(value), selectedValue]);
            }
            setDropdownOpen(false);
            setIsTyping(false);
            setInputValue("");
        };

        // Filter options by input value
        const filteredOptions = inputValue
            ? options.filter(opt => {
                const label = (opt.label || opt.value || opt.additionalInstruction || opt).toLowerCase();
                return label.includes(inputValue.toLowerCase());
            })
            : options;

        return (
            <div ref={containerRef} className="multiselect multiselectpicklist">
                <div
                    className={`selected-options${dropdownOpen ? ' focused' : ''}`}
                    onClick={handleDropdownOpen}
                    tabIndex={0}
                >
                    {normalizeNotes(value).length === 0 && !dropdownOpen && (
                        <span className="none-item">{placeholder}</span>
                    )}
                    {normalizeNotes(value).map((item, idx) => (
                        <span key={item} className="selected-item">
                            <span className="selected-item-text">{item}</span>
                            <button
                                className="cross-icon"
                                onClick={e => { e.stopPropagation(); handleRemove(item); }}
                            >
                                ×
                            </button>
                        </span>
                    ))}
                    {dropdownOpen && (
                        <input
                            ref={inputRef}
                            type="text"
                            className="custom-input-field"
                            value={inputValue}
                            onChange={handleInputChange}
                            onKeyDown={handleInputKeyDown}
                            placeholder={allowCustomInput ? "Type to add custom note or select from list" : "Type to search"}
                            autoFocus
                        />
                    )}
                </div>
                {dropdownOpen && (
                    <PortalDropdown anchorRef={containerRef} openUpward={openUpward} width="max-content" maxHeight={200}>
                        {filteredOptions.length === 0 ? (
                            <li className="dropdown-option-item">
                                <div className="dropdown-option-content">No results</div>
                            </li>
                        ) : (
                            filteredOptions.map(opt => (
                                <li key={opt.additionalInstruction || opt} className="dropdown-option-item">
                                    <div
                                        className="dropdown-option-content"
                                        onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            handleSelect(opt);
                                        }}
                                        onMouseDown={(e) => {
                                            e.preventDefault();
                                        }}
                                    >
                                        {opt.additionalInstruction || opt}
                                    </div>
                                </li>
                            ))
                        )}
                    </PortalDropdown>
                )}
            </div>
        );
    }

    // Custom SingleSelect component for Drug Name and Frequency
    function CustomSingleSelect({ options, value, onChange, placeholder, allowCustomInput = false, onAddNew = null }) {
        const [dropdownOpen, setDropdownOpen] = React.useState(false);
        const [openUpward, setOpenUpward] = React.useState(false);
        const [inputValue, setInputValue] = React.useState("");
        const [isTyping, setIsTyping] = React.useState(false);
        const [lastCommittedValue, setLastCommittedValue] = React.useState(value); // Store last committed value
        const containerRef = React.useRef(null);
        const inputRef = React.useRef(null);

        // Initialize input value when component mounts or value changes
        React.useEffect(() => {
            if (value) {
                const selectedOption = options.find(opt => (opt.value || opt) === value);
                if (selectedOption) {
                    setInputValue(selectedOption.label || selectedOption.value || selectedOption);
                } else if (allowCustomInput) {
                    // If it's a custom input value, display it directly
                    setInputValue(value);
                }
            } else {
                setInputValue("");
            }
        }, [value, options, allowCustomInput]);

        const handleDropdownOpen = () => {
            setDropdownOpen(true);
            setIsTyping(false);
            setLastCommittedValue(value); // Store the current value
            setInputValue(""); // Reset input value so all options show
            setTimeout(() => {
                if (containerRef.current) {
                    const rect = containerRef.current.getBoundingClientRect();
                    const spaceBelow = window.innerHeight - rect.bottom;
                    const spaceAbove = rect.top;
                    const dropdownHeight = 200;
                    setOpenUpward(spaceBelow < dropdownHeight && spaceAbove > dropdownHeight);
                }
                // Focus the input when dropdown opens
                if (inputRef.current) {
                    inputRef.current.focus();
                }
            }, 0);
        };

        React.useEffect(() => {
            if (!dropdownOpen) return;
            function handleClickOutside(event) {
                if (containerRef.current && !containerRef.current.contains(event.target)) {
                    const isDropdownOption = event.target.closest('.options-list');
                    if (!isDropdownOption) {
                        setDropdownOpen(false);
                        setIsTyping(false);
                        // If inputValue is empty, restore the last committed value
                        if (inputValue.trim() === "") {
                            onChange(lastCommittedValue);
                        }
                    }
                }
            }
            document.addEventListener('mousedown', handleClickOutside);
            return () => document.removeEventListener('mousedown', handleClickOutside);
        }, [dropdownOpen, inputValue, lastCommittedValue, onChange]);

        const handleInputChange = (e) => {
            const newValue = e.target.value;
            setInputValue(newValue);
            setIsTyping(true);
            setDropdownOpen(true);
        };

        const handleInputKeyDown = (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                if (allowCustomInput && inputValue.trim()) {
                    onChange(inputValue.trim());
                }
                setDropdownOpen(false);
                setIsTyping(false);
            } else if (e.key === 'Escape') {
                setDropdownOpen(false);
                setIsTyping(false);
                // Reset to original value
                const selectedOption = options.find(opt => (opt.value || opt) === value);
                if (selectedOption) {
                    setInputValue(selectedOption.label || selectedOption.value || selectedOption);
                } else {
                    setInputValue("");
                }
            }
        };

        const handleAddNew = async () => {
            if (onAddNew && inputValue.trim()) {
                try {
                    const newItem = await onAddNew(inputValue.trim());
                    if (newItem) {
                        onChange(newItem.id);
                        setInputValue(newItem.name);
                        setDropdownOpen(false);
                        setIsTyping(false);
                    }
                } catch (error) {
                    console.error('Error adding new item:', error);
                    // Fallback: use the custom input value directly
                    // console.log('Using fallback approach - saving as custom medication name');
                    onChange(inputValue.trim());
                    setDropdownOpen(false);
                    setIsTyping(false);
                }
            }
        };

        const handleSelect = (item) => {
            const selectedValue = item && typeof item === 'object' && item.value !== undefined ? item.value : item;
            const selectedLabel = item && typeof item === 'object' && item.label !== undefined ? item.label : item;
            onChange(selectedValue);
            setInputValue(selectedLabel || selectedValue);
            setDropdownOpen(false);
            setIsTyping(false);
        };

        // Filter options by input value
        const filteredOptions = inputValue
            ? options.filter(opt => {
                const label = (opt.label || opt.value || opt).toLowerCase();
                return label.includes(inputValue.toLowerCase());
            })
            : options;

        return (
            <div ref={containerRef} className="multiselect">
                <div
                    className={`selected-options${dropdownOpen ? ' focused' : ''}`}
                    onClick={handleDropdownOpen}
                    tabIndex={0}
                >
                    {dropdownOpen ? (
                        <input
                            ref={inputRef}
                            type="text"
                            className="custom-input-field"
                            value={inputValue}
                            onChange={handleInputChange}
                            onKeyDown={handleInputKeyDown}
                            placeholder={placeholder}
                            autoFocus
                        />
                    ) : (
                        <span className={`selected-option-text ${!inputValue ? 'custom-placeholder' : ''}`}>
                            {inputValue || placeholder}
                        </span>
                    )}
                </div>
                {dropdownOpen && (
                    <PortalDropdown anchorRef={containerRef} openUpward={openUpward} width={containerRef.current?.offsetWidth || 240} maxHeight={200}>
                        {filteredOptions.length === 0 && inputValue.trim() ? (
                            <>
                                <li className="dropdown-option-item">
                                    <div className="dropdown-option-content">No results</div>
                                </li>
                                {onAddNew && (
                                    <li className="dropdown-option-item add-new-option">
                                        <div
                                            className="dropdown-option-content add-new-button"
                                            onClick={e => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                handleAddNew();
                                            }}
                                            onMouseDown={e => e.preventDefault()}
                                        >
                                            + Add "{inputValue.trim()}" as new medication
                                        </div>
                                    </li>
                                )}
                            </>
                        ) : (
                            filteredOptions.map(opt => (
                                <li key={opt.value || opt} className="dropdown-option-item">
                                    <div
                                        className="dropdown-option-content"
                                        onClick={e => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            handleSelect(opt);
                                        }}
                                        onMouseDown={e => e.preventDefault()}
                                    >
                                        {opt.label || opt.value || opt}
                                    </div>
                                </li>
                            ))
                        )}
                    </PortalDropdown>
                )}
            </div>
        );
    }

    // PortalDropdown component
    function PortalDropdown({ anchorRef, openUpward, children, width = 240, maxHeight = 200 }) {
        const [style, setStyle] = React.useState({});

        React.useLayoutEffect(() => {
            if (anchorRef.current) {
                const rect = anchorRef.current.getBoundingClientRect();
                const dropdownHeight = maxHeight;
                const spaceBelow = window.innerHeight - rect.bottom;
                const spaceAbove = rect.top;
                let top, left;

                if (openUpward && spaceAbove > dropdownHeight) {
                    top = rect.top - dropdownHeight;
                } else {
                    top = rect.bottom;
                }
                left = rect.left;

                setStyle({
                    position: 'fixed',
                    top: top,
                    left: left,
                    width: rect.width || width,
                    maxHeight: dropdownHeight,
                    zIndex: 9999,
                });
            }
        }, [anchorRef, openUpward, width, maxHeight]);

        return ReactDOM.createPortal(
            <ul className="options-list" style={style}>
                {children}
            </ul>,
            document.body
        );
    }

    return (
        <div className="modern-widget-container">
            <h3 className="heading">Medications Prescription</h3>
            {error && <div className="error-banner">Error: {error}</div>}
            {showAlert && (
                <div className={`top-toast ${toastType} show`}>
                    <span className="toast-icon">
                        {toastType === 'success' && (
                            <svg width="18" height="18" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#34c759"/><path d="M8.5 12.5l2 2 4-4" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                        )}
                        {toastType === 'info' && (
                            <svg width="18" height="18" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#007aff"/><text x="12" y="16" textAnchor="middle" fontSize="12" fill="#fff" fontFamily="Arial" fontWeight="bold">i</text></svg>
                        )}
                        {toastType === 'warning' && (
                            <svg width="18" height="18" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#ffcc00"/><text x="12" y="16" textAnchor="middle" fontSize="15" fill="#fff" fontFamily="Arial" fontWeight="bold">!</text></svg>
                        )}
                    </span>
                    <span className="toast-message">{alertMessage}</span>
                    <button className="toast-close" onClick={() => setShowAlert(false)}>&times;</button>
                </div>
            )}
            <div className="modern-table-container">
                <table className="modern-table">
                    <thead>
                        <tr>
                            <th></th>
                            {MEDICATION_FIELDS.map(field => (
                                <th key={field.api_name}>{field.field_label}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {prescriptions.map((prescription, index) => (
                            <tr key={index}>
                                <td className="delete-cell">
                                    <img src={deleteIcon} alt="Delete" className="delete-icon" onClick={() => removeRow(index)} />
                                </td>
                                {MEDICATION_FIELDS.map(field => {
                                    // Render each cell based on api_name and data type
                                    switch (field.api_name) {
                                        case "Medication":
                                            return (
                                                <td key={field.api_name}>
                                                    <CustomSingleSelect
                                                        options={medicationsData.map(med => ({ value: med.id, label: med.name }))}
                                                        value={prescription.medication}
                                                        onChange={val => handleRowChange(index, 'medication', val)}
                                                        placeholder="Select Drug"
                                                        allowCustomInput={true}
                                                        onAddNew={addNewMedication}
                                                    />
                                                </td>
                                            );
                                        case "Duration":
                                            return (
                                                <td key={field.api_name}>
                                                    <input
                                                        className="modern-input"
                                                        value={prescription.duration}
                                                        onChange={e => handleRowChange(index, 'duration', e.target.value)}
                                                        placeholder="Duration"
                                                    />
                                                </td>
                                            );
                                        case "Frequency":
                                            return (
                                                <td key={field.api_name}>
                                                    <CustomSingleSelect
                                                        options={frequencyValues.map(f => ({ value: f.frequency, label: f.frequency }))}
                                                        value={prescription.frequency}
                                                        onChange={val => handleRowChange(index, 'frequency', val)}
                                                        placeholder="Select Frequency"
                                                    />
                                                </td>
                                            );
                                        case "Additional_Instruction":
                                            return (
                                                <td key={field.api_name}>
                                                    <CustomMultiSelect
                                                        options={additionalInstructionsValues}
                                                        value={Array.isArray(prescription.additionalNotes) ? prescription.additionalNotes : (prescription.additionalNotes ? [prescription.additionalNotes] : [])}
                                                        onChange={selected => handleRowChange(index, 'additionalNotes', selected)}
                                                        placeholder="Select Instructions"
                                                        allowCustomInput={true}
                                                    />
                                                </td>
                                            );
                                        case "Patient Instructions":
                                            return (
                                                <td key={field.api_name}>
                                                    <Pills
                                                        value={prescription.patientInstructions}
                                                        onChange={val => handleRowChange(index, 'patientInstructions', val)}
                                                    />
                                                </td>
                                            );
                                        case "Prescribed_Item_Status":
                                            return (
                                                <td key={field.api_name}>
                                                    <CustomSingleSelect
                                                        options={billableStatusValues.map(status => ({ value: status, label: status }))}
                                                        value={prescription.billableStatus}
                                                        onChange={val => handleRowChange(index, 'billableStatus', val)}
                                                        placeholder="Select Status"
                                                    />
                                                </td>
                                            );
                                        case "Note":
                                            return (
                                                <td key={field.api_name}>
                                                    <input
                                                        className="modern-input"
                                                        value={prescription.note || ''}
                                                        onChange={e => handleRowChange(index, 'note', e.target.value)}
                                                        placeholder="Notes"
                                                    />
                                                </td>
                                            );
                                        default:
                                            return <td key={field.api_name}></td>;
                                    }
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
                <button className="add-drug-btn" onClick={addRow}>+ Add New Drug</button>
            </div>
            <div className="footer">
                <div className="maen-info">M-A-E-N - Morning - Afternoon - Evening - Night</div>
                {isDirty && (
                    <button className="save-btn" onClick={handleSave} disabled={loading}>
                        {loading ? 'Saving...' : 'Saved'}
                    </button>
                )}
            </div>
        </div>
    );
};

export default MedicationsPrescription;