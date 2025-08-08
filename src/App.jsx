import { useState } from 'react'
import React from 'react';
import MedicationsPrescription from './MedicationsPrescription.jsx';
import reactLogo from './assets/react.svg'
import viteLogo from '/vite.svg'
import './App.css'

function App() {
  const [count, setCount] = useState(0)

  return (
    <div>
      <MedicationsPrescription />
    </div>
  );
}

export default App
