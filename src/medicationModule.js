// src/medicationModule.js

export function getAllRecords(moduleName) {
  if (moduleName === "Medications") {
    return [
      { id: "1", name: "Paracetamol" },
      { id: "2", name: "Ibuprofen" },
      { id: "3", name: "Amoxicillin" }
      // Add more medications as needed
    ];
  }
  return [];
} 