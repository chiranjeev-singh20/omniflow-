export const FORM_TEMPLATES = {
  farmer: {
    id: 'farmer',
    name: 'Farmer Crop & Subsidy (PM-KISAN)',
    requiredDocs: [
      { id: 'gov_id', label: '12-Digit Government ID (Aadhaar)' },
      { id: 'land_rtc', label: 'Land Passbook / RTC / Patta' },
      { id: 'income_cert', label: 'Income Certificate' },
    ],
    docs: {
      'en-IN': 'Required documents: 12-digit Government ID, Land Passbook / RTC, and Income Certificate.',
      'hi-IN': 'आवश्यक दस्तावेज: 12-अंकीय पहचान पत्र, भूमि पासबुक और आय प्रमाण पत्र।',
      'kn-IN': 'ಅಗತ್ಯ ದಾಖಲೆಗಳು: 12-ಅಂಕಿಯ ಗುರುತಿನ ಚೀಟಿ, ಪಹಣಿ (RTC) ಮತ್ತು ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ.',
    },
    fields: [
      { key: 'fullName', label: 'Farmer Full Name', placeholder: 'e.g., Ramesh Gowda', validate: (v) => v.trim().length >= 3 },
      { key: 'govId', label: '12-Digit Government ID', placeholder: '12-digit ID number', isSensitiveId: true, validate: (v) => /^\d{12}$/.test(v.replace(/\s+/g, '')) },
      { key: 'mobile', label: 'Mobile Number (10 Digits)', placeholder: '10-digit mobile', validate: (v) => /^[6-9]\d{9}$/.test(v.replace(/\D/g, '').slice(-10)) },
      { key: 'villageDistrict', label: 'Village / District', placeholder: 'e.g., Maddur, Mandya', validate: (v) => v.trim().length >= 3 },
      { key: 'landSurvey', label: 'Land Survey / Patta No.', placeholder: 'e.g., SY-142/2B', validate: (v) => v.trim().length >= 2 },
      { key: 'annualIncome', label: 'Annual Income (₹)', placeholder: 'e.g., 85000', validate: (v) => /^\d+$/.test(v.replace(/[₹,\s]/g, '')) && Number(v.replace(/[₹,\s]/g, '')) > 0 },
    ],
  },
  pension: {
    id: 'pension',
    name: 'Senior / Disability Welfare Pension',
    requiredDocs: [
      { id: 'gov_id', label: '12-Digit Government ID' },
      { id: 'age_cert', label: 'Age / Medical Certificate' },
      { id: 'bank_passbook', label: 'Bank Passbook / IFSC' },
    ],
    docs: {
      'en-IN': 'Required documents: 12-digit Government ID, Age / Medical Certificate, and Bank Passbook.',
      'hi-IN': 'आवश्यक दस्तावेज: 12-अंकीय पहचान पत्र, आयु प्रमाण पत्र और बैंक पासबुक।',
      'kn-IN': 'ಅಗತ್ಯ ದಾಖಲೆಗಳು: 12-ಅಂಕಿಯ ಗುರುತಿನ ಚೀಟಿ, ವಯಸ್ಸಿನ ಪ್ರಮಾಣಪತ್ರ ಮತ್ತು ಬ್ಯಾಂಕ್ ಪಾಸ್‌ಬುಕ್.',
    },
    fields: [
      { key: 'fullName', label: 'Beneficiary Full Name', placeholder: 'e.g., Lakshmamma', validate: (v) => v.trim().length >= 3 },
      { key: 'govId', label: '12-Digit Government ID', placeholder: '12-digit ID number', isSensitiveId: true, validate: (v) => /^\d{12}$/.test(v.replace(/\s+/g, '')) },
      { key: 'ageYears', label: 'Age (Years)', placeholder: 'e.g., 68', validate: (v) => /^\d{1,3}$/.test(v.trim()) && Number(v) >= 18 && Number(v) <= 120 },
      { key: 'mobile', label: 'Contact / Nominee Mobile', placeholder: '10-digit mobile', validate: (v) => /^[6-9]\d{9}$/.test(v.replace(/\D/g, '').slice(-10)) },
      { key: 'villageDistrict', label: 'Village / District', placeholder: 'e.g., Hoskote, Bengaluru Rural', validate: (v) => v.trim().length >= 3 },
      { key: 'bankIfsc', label: 'Bank Account / IFSC', placeholder: 'e.g., SBIN0004122', validate: (v) => /^[A-Z]{4}0[A-Z0-9]{6}$/i.test(v.trim()) || v.trim().length >= 8 },
    ],
  },
  scholarship: {
    id: 'scholarship',
    name: 'Student Scholarship & Income Cert',
    requiredDocs: [
      { id: 'gov_id', label: 'Student 12-Digit ID' },
      { id: 'marks_card', label: 'Previous Marks Card / Bonafide' },
      { id: 'income_cert', label: 'Family Income Certificate' },
    ],
    docs: {
      'en-IN': 'Required documents: Student 12-digit ID, Previous Marks Card, and Family Income Certificate.',
      'hi-IN': 'आवश्यक दस्तावेज: छात्र का 12-अंकीय पहचान पत्र, अंक पत्र और परिवार का आय प्रमाण पत्र।',
      'kn-IN': 'ಅಗತ್ಯ ದಾಖಲೆಗಳು: ವಿದ್ಯಾರ್ಥಿಯ 12-ಅಂಕಿಯ ಗುರುತಿನ ಚೀಟಿ, ಅಂಕಪಟ್ಟಿ ಮತ್ತು ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ.',
    },
    fields: [
      { key: 'fullName', label: 'Student Full Name', placeholder: 'e.g., Kavya S', validate: (v) => v.trim().length >= 3 },
      { key: 'govId', label: 'Student 12-Digit ID', placeholder: '12-digit ID number', isSensitiveId: true, validate: (v) => /^\d{12}$/.test(v.replace(/\s+/g, '')) },
      { key: 'guardianName', label: 'Parent / Guardian Name', placeholder: 'e.g., Suresh Babu', validate: (v) => v.trim().length >= 3 },
      { key: 'mobile', label: 'Parent Mobile Number', placeholder: '10-digit mobile', validate: (v) => /^[6-9]\d{9}$/.test(v.replace(/\D/g, '').slice(-10)) },
      { key: 'institution', label: 'School / College Name', placeholder: 'e.g., Govt PU College, Mandya', validate: (v) => v.trim().length >= 3 },
      { key: 'annualIncome', label: 'Family Annual Income (₹)', placeholder: 'e.g., 60000', validate: (v) => /^\d+$/.test(v.replace(/[₹,\s]/g, '')) && Number(v.replace(/[₹,\s]/g, '')) > 0 },
    ],
  },
};

export const PRIVACY_SCRIPTS = {
  'en-IN': {
    label: 'English',
    ocrLang: 'eng',
    privacyNotice:
      'Privacy Guarantee: Any document uploaded or photographed is read only in temporary memory to fill your form and is immediately deleted. Only your filled answers and missing fields are saved. Do you accept?',
  },
  'hi-IN': {
    label: 'हिन्दी (Hindi)',
    ocrLang: 'eng+hin',
    privacyNotice:
      'गोपनीयता सूचना: अपलोड की गई फ़ाइल या खींची गई फ़ोटो केवल फ़ॉर्म भरने के लिए पढ़ी जाएगी और तुरंत हटा दी जाएगी। केवल भरे गए उत्तर और अधूरे फ़ील्ड सहेजे जाएंगे। क्या आप सहमत हैं?',
  },
  'kn-IN': {
    label: 'ಕನ್ನಡ (Kannada)',
    ocrLang: 'eng+kan',
    privacyNotice:
      'ಗೌಪ್ಯತಾ ಖಾತರಿ: ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ದಾಖಲೆ ಅಥವಾ ತೆಗೆದ ಫೋಟೋವನ್ನು ಫಾರ್ಮ್ ತುಂಬಲು ಮಾತ್ರ ಬಳಸಿ ತಕ್ಷಣವೇ ಅಳಿಸಲಾಗುತ್ತದೆ. ಭರ್ತಿ ಮಾಡಿದ ವಿವರಗಳು ಮತ್ತು ಬಾಕಿ ಮಾಹಿತಿಯನ್ನು ಮಾತ್ರ ಉಳಿಸಲಾಗುತ್ತದೆ. ನೀವು ಒಪ್ಪುತ್ತೀರಾ?',
  },
};

export function hydrateCustomTemplate(raw) {
  const fields = (raw.fields || []).map((f) => ({
    key: f.key,
    label: f.label,
    placeholder: f.placeholder || `Enter ${f.label}`,
    isSensitiveId: Boolean(f.isSensitiveId),
    validate: f.isSensitiveId
      ? (v) => /^\d{12}$/.test(v.replace(/\s+/g, ''))
      : f.type === 'mobile'
      ? (v) => /^[6-9]\d{9}$/.test(v.replace(/\D/g, '').slice(-10))
      : f.type === 'number'
      ? (v) => /^\d+$/.test(v.replace(/[₹,\s]/g, '')) && Number(v.replace(/[₹,\s]/g, '')) > 0
      : (v) => v.trim().length >= 2,
  }));

  return {
    id: raw.id,
    name: raw.name,
    isCustom: true,
    requiredDocs: raw.requiredDocs || [{ id: 'supporting_doc', label: 'Supporting Document / Form' }],
    docs: {
      'en-IN': `Custom Form: ${raw.name}. Scan or upload the supporting form/document to auto-fill fields.`,
      'hi-IN': `कस्टम फ़ॉर्म: ${raw.name}। फ़ील्ड भरने के लिए दस्तावेज़ स्कैन या अपलोड करें।`,
      'kn-IN': `ಕಸ್ಟಮ್ ಫಾರ್ಮ್: ${raw.name}. ವಿವರಗಳನ್ನು ತುಂಬಲು ದಾಖಲೆಯನ್ನು ಸ್ಕ್ಯಾನ್ ಅಥವಾ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.`,
    },
    fields,
  };
}
