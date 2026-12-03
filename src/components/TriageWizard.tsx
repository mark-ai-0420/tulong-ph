'use client';
import { WizardStepper } from '@/components/shared/WizardStepper';

import React, { useState, useEffect } from 'react';

import { PatientProfile, RepresentativeProfile, MedicalCase, StoredDocument, ApplicationRecord } from '@/types/assistance';
import { calculateAidStacking, TriageResult } from '@/lib/triageEngine';
import { Language, translations } from '@/lib/i18n';

import { saveApplications, loadApplications } from '@/lib/storage';
import { loadRouteStep, saveRouteStep, type PillarWizardStep } from '@/lib/routeMemory';

import { DetailedBillBreakdown } from '@/lib/billingCalculator';

import { TriageStep1Patient, RELATIONSHIP_OPTIONS } from './triage/TriageStep1Patient';
import { TriageStep2Hospital } from './triage/TriageStep2Hospital';
import { TriageStep3Roadmap } from './triage/TriageStep3Roadmap';
import { TriageAssistantModals } from './triage/TriageAssistantModals';
import type { MedicalPrintableForm } from './PrintFormsView';

const copy = {
  requiredFirstName: {
    taglish: 'Pakisulat ang first name ng pasyente',
    cebuano: "Palihog isulat ang unang ngalan sa pasyente",
    hil: "Palihog isulat ang una nga ngalan sang pasyente",
    war: "Alayon igsurat an siyahan nga ngaran han pasyente",
    ilocano: "Pangngaasim nga isurat ti umuna a nagan ti pasiente",
    en: 'First name is required',
  },
  requiredLastName: {
    taglish: 'Pakisulat ang last name ng pasyente',
    cebuano: "Palihog isulat ang apelyido sa pasyente",
    hil: "Palihog isulat ang apelyido sang pasyente",
    war: "Alayon igsurat an apelyido han pasyente",
    ilocano: "Pangngaasim nga isurat ti apelyido ti pasiente",
    en: 'Last name is required',
  },
  requiredContact: {
    taglish: 'Pakisulat ang contact number ng pasyente',
    cebuano: "Palihog isulat ang numero sa pasyente",
    hil: "Palihog isulat ang numero sang pasyente",
    war: "Alayon igsurat an numero han telepono han pasyente",
    ilocano: "Pangngaasim nga isurat ti numero ti telepono ti pasiente",
    en: 'Contact number is required',
  },
  checkPatientDetails: {
    taglish: 'Pakisuri ang mga pulang field bago magpatuloy.',
    cebuano: "Palihog susiha ang mga kahon nga gimarkahan una mopadayon.",
    hil: "Palihog usisaa ang mga kahon nga ginmarkahan antes magpadayon.",
    war: "Alayon usisaha an mga kahon nga ginmarkahan antes magpadayon.",
    ilocano: "Pangngaasim a kitaen dagiti nakamarka a kahon sakbay nga agtuloy.",
    en: 'Please review the highlighted fields before continuing.',
  },
  requiredDiagnosis: {
    taglish: 'Pakisulat ang diagnosis o karamdaman',
    cebuano: "Palihog isulat ang diagnosis o sakit",
    hil: "Palihog isulat ang diagnosis ukon balatian",
    war: "Alayon igsurat an diagnosis o sakit",
    ilocano: "Pangngaasim nga isurat ti diagnosis wenno sakit",
    en: 'Diagnosis is required',
  },
  requiredHospital: {
    taglish: 'Pakisulat ang pangalan ng ospital',
    cebuano: "Palihog isulat ang ngalan sa ospital",
    hil: "Palihog isulat ang ngalan sang ospital",
    war: "Alayon igsurat an ngaran han ospital",
    ilocano: "Pangngaasim nga isurat ti nagan ti ospital",
    en: 'Hospital name is required',
  },
  requiredBill: {
    taglish: 'Kailangang mas mataas sa ₱0 ang kabuuang hospital bill',
    cebuano: "Kinahanglang labaw sa ₱0 ang kinatibuk-ang bayranan sa ospital",
    hil: "Dapat labaw sa ₱0 ang kabug-usan nga balayran sa ospital",
    war: "Kinahanglan labaw ha ₱0 an kabug-osan nga bayranon ha ospital",
    ilocano: "Masapul a nasurok ngem ₱0 ti dagup ti bayadan iti ospital",
    en: 'Total hospital bill must be greater than ₱0',
  },
  checkHospitalDetails: {
    taglish: 'Pakisulat ang diagnosis, ospital, at kabuuang halaga ng bill bago magpatuloy.',
    cebuano: "Palihog isulat ang diagnosis, ospital, ug kinatibuk-ang bayranan una mopadayon.",
    hil: "Palihog isulat ang diagnosis, ospital, kag kabug-usan nga balayran antes magpadayon.",
    war: "Alayon igsurat an diagnosis, ngaran han ospital, ngan kabug-osan nga bayranon antes magpadayon.",
    ilocano: "Pangngaasim nga isurat ti diagnosis, nagan ti ospital, ken dagup ti bayadan sakbay nga agtuloy.",
    en: 'Please provide the diagnosis, hospital name, and total bill before continuing.',
  },
  patientStep: {
    taglish: 'Pasyente',
    cebuano: "Pasyente",
    hil: "Pasyente",
    war: "Pasyente",
    ilocano: "Pasiente",
    en: 'Patient',
  },
  patientHint: {
    taglish: 'Sino ang may sakit?',
    cebuano: "Kinsa ang nasakit?",
    hil: "Sin-o ang nagmasakit?",
    war: "Hin-o an may sakit?",
    ilocano: "Siasino ti masakit?",
    en: 'Who is the patient?',
  },
  hospitalStep: {
    taglish: 'Ospital at Bill',
    cebuano: "Ospital ug Bayranan",
    hil: "Ospital kag Balayran",
    war: "Ospital ngan Bayranon",
    ilocano: "Ospital ken Bayadan",
    en: 'Hospital & Bill',
  },
  hospitalHint: {
    taglish: 'Magkano ang babayaran?',
    cebuano: "Pila ang bayranan?",
    hil: "Pila ang balayran?",
    war: "Pira an bayranon?",
    ilocano: "Mano ti bayadan?",
    en: 'How much is the bill?',
  },
  roadmapStep: {
    taglish: 'Gabay sa Tulong',
    cebuano: "Giya sa Tabang",
    hil: "Giya sa Bulig",
    war: "Giya ha Bulig",
    ilocano: "Giya iti Tulong",
    en: 'Aid Roadmap',
  },
  roadmapHint: {
    taglish: 'Paano mababawasan?',
    cebuano: "Unsaon pagpamenos sa bayranan?",
    hil: "Paano mapanubo ang balayran?",
    war: "Paonan-o maiibanan an bayranon?",
    ilocano: "Kasano a mabassitan ti bayadan?",
    en: 'Step-by-step aid',
  },
} satisfies Record<string, Record<Language, string>>;

interface TriageWizardProps {
  patient: PatientProfile;
  representative: RepresentativeProfile;
  medicalCase: MedicalCase;
  documents?: StoredDocument[];
  applications?: ApplicationRecord[];
  onSaveApplications?: (apps: ApplicationRecord[]) => void;
  onUpdatePatient: (p: PatientProfile) => void;
  onUpdateRepresentative: (r: RepresentativeProfile) => void;
  onUpdateMedicalCase: (c: MedicalCase) => void;
  onNavigateToTab: (tab: string) => void;
  onOpenPrintForm?: (form?: MedicalPrintableForm) => void;
  hydrated?: boolean;
  stepOverride?: PillarWizardStep;
  onClearBridgeOverride?: () => void;
  writesBlocked?: boolean;
  language: Language;
}

function isStep1SilentlyValid(patient: PatientProfile, representative: RepresentativeProfile): boolean {
  if (!patient.firstName?.trim() || !patient.lastName?.trim()) return false;
  const digitsOnly = (patient.contactNumber || '').replace(/\D/g, '');
  if (!patient.contactNumber?.trim() || digitsOnly.length !== 11 || !digitsOnly.startsWith('09')) return false;
  const philhealthDigits = (patient.philhealthNumber || '').replace(/\D/g, '');
  if (patient.philhealthNumber?.trim() && philhealthDigits.length !== 12) return false;
  if (!representative.isPatientHimself) {
    if (!representative.fullName?.trim()) return false;
    if (!representative.relationshipToPatient?.trim() || representative.relationshipToPatient === 'Iba pa / Other') return false;
  }
  return true;
}

function isStep2SilentlyValid(medicalCase: MedicalCase): boolean {
  if (medicalCase.category === 'burial_funeral') return true;
  return Boolean(
    medicalCase.diagnosis?.trim()
    && medicalCase.hospitalName?.trim()
    && medicalCase.totalHospitalBill > 0
  );
}

export const TriageWizard: React.FC<TriageWizardProps> = ({
  patient,
  representative,
  medicalCase,
  documents = [],
  applications = [],
  onSaveApplications,
  onUpdatePatient,
  onUpdateRepresentative,
  onUpdateMedicalCase,
  onNavigateToTab,
  onOpenPrintForm,
  hydrated = true,
  stepOverride,
  onClearBridgeOverride,
  writesBlocked = false,
  language,
}) => {
  const t = translations[language];
  const [rawStep, setCurrentStep] = useState<number>(stepOverride ?? 1);
  const currentStep = stepOverride ?? rawStep;
  const [stepDirection, setStepDirection] = useState<'forward' | 'backward' | null>(null);
  const restoredStepOnceRef = React.useRef(false);
  const navigateToStep = (step: number, persist = true) => {
    if (step === currentStep) return;
    restoredStepOnceRef.current = true;
    setStepDirection(step > currentStep ? 'forward' : 'backward');
    setCurrentStep(step);
    if (persist) {
      if (stepOverride !== undefined) onClearBridgeOverride?.();
      if (!writesBlocked) {
        const clamped: PillarWizardStep = step === 2 ? 2 : step === 3 ? 3 : 1;
        saveRouteStep('medical', clamped);
      }
    }
  };
  const stepMotionClass = stepDirection ? `step-enter-${stepDirection} motion-reduce:animate-none` : '';
  const [triageResult, setTriageResult] = useState<TriageResult | null>(null);

  useEffect(() => {
    if (stepOverride !== undefined || !hydrated || restoredStepOnceRef.current) return;
    const savedStep = loadRouteStep('medical');
    if (savedStep === 1) {
      restoredStepOnceRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      restoredStepOnceRef.current = true;
      if (!isStep1SilentlyValid(patient, representative)) {
        setCurrentStep(1);
        return;
      }
      if (savedStep === 2) {
        setCurrentStep(2);
        return;
      }
      if (!isStep2SilentlyValid(medicalCase)) {
        setCurrentStep(2);
        return;
      }
      setTriageResult(calculateAidStacking(patient, medicalCase));
      setCurrentStep(3);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [hydrated, medicalCase, patient, representative, stepOverride]);

  useEffect(() => {
    const resetStep = () => {
      setCurrentStep(1);
      setTriageResult(null);
    };
    window.addEventListener('tulongph-data-cleared', resetStep);
    return () => window.removeEventListener('tulongph-data-cleared', resetStep);
  }, []);

  // Validation State
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Modal State for Embedded Full Assistants & Infographic (PCSO / Senate / PACe / LGU / Infographic / Transfer Rights)
  const [activeModal, setActiveModal] = useState<'pcso' | 'senate' | 'pace' | 'lgu_congressional' | 'infographic' | 'transfer_rights' | null>(null);
  const [localApplications, setLocalApplications] = useState<ApplicationRecord[]>(applications || []);
  const [autoCalculationState, setAutoCalculationState] = useState<DetailedBillBreakdown | null>(null);

  // Step 2 & Step 3 QoL State
  const [showRa11463Details, setShowRa11463Details] = useState<boolean>(false);
  const [roadmapSearchQuery, setRoadmapSearchQuery] = useState<string>('');

  const [prevApplications, setPrevApplications] = useState<ApplicationRecord[] | undefined>(applications);
  if (applications !== prevApplications) {
    setPrevApplications(applications);
    if (applications && applications.length > 0) {
      setLocalApplications(applications);
    }
  }

  // Load applications from IndexedDB if not passed in props
  useEffect(() => {
    if (!applications || applications.length === 0) {
      loadApplications().then((saved) => {
        if (saved && saved.length > 0) {
          setLocalApplications(saved);
        }
      });
    }
  }, [applications]);

  // Save applications persistent handler
  const handleSaveApplications = async (apps: ApplicationRecord[]) => {
    setLocalApplications(apps);
    await saveApplications(apps);
    onSaveApplications?.(apps);
  };

  // Step 1 Representative Relationship Custom Write-in State
  const [customRelation, setCustomRelation] = useState<string>(() => {
    if (
      !representative.isPatientHimself &&
      representative.relationshipToPatient &&
      !(RELATIONSHIP_OPTIONS.slice(0, 11) as readonly string[]).includes(representative.relationshipToPatient)
    ) {
      return representative.relationshipToPatient === 'Iba pa / Other'
        ? ''
        : representative.relationshipToPatient;
    }
    return '';
  });

  const isKnownCanonicalRelation = (RELATIONSHIP_OPTIONS.slice(0, 11) as readonly string[]).includes(
    representative.relationshipToPatient
  );
  const relationSelectValue = representative.isPatientHimself
    ? 'Self'
    : isKnownCanonicalRelation
    ? representative.relationshipToPatient
    : 'Iba pa / Other';

  const handleRelationChange = (val: string) => {
    if (val === 'Iba pa / Other') {
      onUpdateRepresentative({
        ...representative,
        relationshipToPatient: customRelation.trim() ? customRelation.trim() : 'Iba pa / Other',
      });
    } else {
      onUpdateRepresentative({
        ...representative,
        relationshipToPatient: val,
      });
      clearFieldError('representativeRelationship');
    }
  };

  const handleCustomRelationChange = (val: string) => {
    setCustomRelation(val);
    onUpdateRepresentative({
      ...representative,
      relationshipToPatient: val.trim() ? val : 'Iba pa / Other',
    });
    if (val.trim()) {
      clearFieldError('representativeRelationship');
    }
  };

  // Helper to compute patient age from dateOfBirth
  const getPatientAge = (): number | undefined => {
    if (!patient.dateOfBirth) return undefined;
    const dob = new Date(patient.dateOfBirth);
    if (isNaN(dob.getTime())) return undefined;
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    return age;
  };

  const calculatedAge = getPatientAge();

  // Field validation and error clearance helpers
  const isFieldInvalid = (fieldKey: string) => Boolean(touched[fieldKey] && errors[fieldKey]);

  const clearFieldError = (fieldKey: string) => {
    if (errors[fieldKey]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[fieldKey];
        return next;
      });
    }
    if (bannerError) {
      setBannerError(null);
    }
  };

  // Step 1 Validation Gate
  const validateStep1 = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!patient.firstName || !patient.firstName.trim()) {
      newErrors.firstName = copy.requiredFirstName[language];
    }

    if (!patient.lastName || !patient.lastName.trim()) {
      newErrors.lastName = copy.requiredLastName[language];
    }

    const digitsOnly = (patient.contactNumber || '').replace(/\D/g, '');
    if (!patient.contactNumber || !patient.contactNumber.trim()) {
      newErrors.contactNumber = copy.requiredContact[language];
    } else if (digitsOnly.length !== 11 || !digitsOnly.startsWith('09')) {
      newErrors.contactNumber = t.errContactDigits;
    }

    // Optional PhilHealth validation: If provided, must be exactly 12 digits
    const philhealthDigits = (patient.philhealthNumber || '').replace(/\D/g, '');
    if (patient.philhealthNumber && patient.philhealthNumber.trim() && philhealthDigits.length !== 12) {
      newErrors.philhealthNumber = t.errPhilhealthDigits;
    }

    if (!representative.isPatientHimself) {
      if (!representative.fullName || !representative.fullName.trim()) {
        newErrors.representativeFullName = t.errRepNameRequired;
      }
      if (
        !representative.relationshipToPatient ||
        !representative.relationshipToPatient.trim() ||
        representative.relationshipToPatient === 'Iba pa / Other'
      ) {
        newErrors.representativeRelationship = t.errRepRelRequired;
      }
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      const newTouched: Record<string, boolean> = {
        firstName: true,
        lastName: true,
        contactNumber: true,
      };
      if (newErrors.philhealthNumber) {
        newTouched.philhealthNumber = true;
      }
      if (!representative.isPatientHimself) {
        newTouched.representativeFullName = true;
        newTouched.representativeRelationship = true;
      }
      setTouched((prev) => ({ ...prev, ...newTouched }));

      setBannerError(copy.checkPatientDetails[language]);

      const firstErrorId =
        !representative.isPatientHimself && newErrors.representativeFullName
          ? 'rep-full-name'
          : !representative.isPatientHimself && newErrors.representativeRelationship
          ? (relationSelectValue === 'Iba pa / Other' ? 'rep-relationship-other' : 'rep-relationship')
          : newErrors.firstName
          ? 'patient-first-name'
          : newErrors.lastName
          ? 'patient-last-name'
          : newErrors.contactNumber
          ? 'patient-contact'
          : newErrors.philhealthNumber
          ? 'patient-philhealth'
          : null;

      if (firstErrorId) {
        setTimeout(() => {
          const el = document.getElementById(firstErrorId);
          if (el) {
            el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' });
            el.focus();
          }
        }, 50);
      }

      return false;
    }

    setBannerError(null);
    return true;
  };

  const handleNextToStep2 = () => {
    if (validateStep1()) {
      navigateToStep(2);
      setBannerError(null);
      window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
  };

  // Step 2 Validation Gate
  const validateStep2 = (): boolean => {
    if (medicalCase.category === 'burial_funeral') {
      setErrors({});
      setBannerError(null);
      return true;
    }
    const newErrors: Record<string, string> = {};

    if (!medicalCase.diagnosis || !medicalCase.diagnosis.trim()) {
      newErrors.diagnosis = copy.requiredDiagnosis[language];
    }

    if (!medicalCase.hospitalName || !medicalCase.hospitalName.trim()) {
      newErrors.hospitalName = copy.requiredHospital[language];
    }

    if (!medicalCase.totalHospitalBill || medicalCase.totalHospitalBill <= 0) {
      newErrors.totalHospitalBill = copy.requiredBill[language];
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      setTouched((prev) => ({
        ...prev,
        diagnosis: true,
        hospitalName: true,
        totalHospitalBill: true,
      }));

      setBannerError(copy.checkHospitalDetails[language]);

      const firstErrorId = newErrors.diagnosis
        ? 'case-diagnosis'
        : newErrors.hospitalName
        ? 'hospital-name'
        : newErrors.totalHospitalBill
        ? 'total-bill'
        : null;

      if (firstErrorId) {
        setTimeout(() => {
          const el = document.getElementById(firstErrorId);
          if (el) {
            el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' });
            el.focus();
          }
        }, 50);
      }

      return false;
    }

    setBannerError(null);
    return true;
  };

  const handleGenerateRoadmap = () => {
    const result = calculateAidStacking(patient, medicalCase);
    setTriageResult(result);
    navigateToStep(3);
    setBannerError(null);
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };

  const handleCalculateRoadmap = () => {
    if (validateStep2()) {
      handleGenerateRoadmap();
    }
  };

  return (
    <div className="space-y-6">
      <WizardStepper currentStep={currentStep} onStepChange={(step) => {
        if (step === 3) {
          if (!validateStep1()) {
            navigateToStep(1);
            return;
          }
          if (!validateStep2()) {
            navigateToStep(2);
            return;
          }
          handleGenerateRoadmap();
          return;
        }
        navigateToStep(step);
        setBannerError(null);
      }} steps={[
        { title: copy.patientStep[language], subtitle: copy.patientHint[language] },
        { title: copy.hospitalStep[language], subtitle: copy.hospitalHint[language] },
        { title: copy.roadmapStep[language], subtitle: copy.roadmapHint[language] },
      ]} />

      {currentStep === 1 && (
        <TriageStep1Patient
          calculatedAge={calculatedAge}
          patient={patient}
          representative={representative}
          language={language}
          onUpdatePatient={onUpdatePatient}
          onUpdateRepresentative={onUpdateRepresentative}
          stepMotionClass={stepMotionClass}
          bannerError={bannerError}
          errors={errors}
          isFieldInvalid={isFieldInvalid}
          clearFieldError={clearFieldError}
          setTouched={setTouched}
          relationSelectValue={relationSelectValue}
          customRelation={customRelation}
          handleRelationChange={handleRelationChange}
          handleCustomRelationChange={handleCustomRelationChange}
          handleNextToStep2={handleNextToStep2}
        />
      )}

      {currentStep === 2 && (
        <TriageStep2Hospital
          getPatientAge={getPatientAge}
          calculatedAge={calculatedAge}
          setBannerError={setBannerError}
          patient={patient}
          medicalCase={medicalCase}
          language={language}
          onUpdateMedicalCase={onUpdateMedicalCase}
          stepMotionClass={stepMotionClass}
          bannerError={bannerError}
          errors={errors}
          isFieldInvalid={isFieldInvalid}
          clearFieldError={clearFieldError}
          setTouched={setTouched}
          navigateToStep={navigateToStep}
          handleCalculateRoadmap={handleCalculateRoadmap}
          showRa11463Details={showRa11463Details}
          setShowRa11463Details={setShowRa11463Details}
          autoCalculationState={autoCalculationState}
          setAutoCalculationState={setAutoCalculationState}
        />
      )}

      {currentStep === 3 && triageResult && (
        <TriageStep3Roadmap
          setBannerError={setBannerError}
          patient={patient}
          representative={representative}
          medicalCase={medicalCase}
          documents={documents}
          language={language}
          onNavigateToTab={onNavigateToTab}
          onOpenPrintForm={onOpenPrintForm}
          writesBlocked={writesBlocked}
          stepMotionClass={stepMotionClass}
          navigateToStep={navigateToStep}
          triageResult={triageResult}
          roadmapSearchQuery={roadmapSearchQuery}
          setRoadmapSearchQuery={setRoadmapSearchQuery}
          setActiveModal={setActiveModal}
          localApplications={localApplications}
          handleSaveApplications={handleSaveApplications}
        />
      )}

      <TriageAssistantModals
        patient={patient}
        representative={representative}
        medicalCase={medicalCase}
        documents={documents}
        language={language}
        onNavigateToTab={onNavigateToTab}
        activeModal={activeModal}
        setActiveModal={setActiveModal}
        localApplications={localApplications}
        handleSaveApplications={handleSaveApplications}
      />
    </div>
  );
};
