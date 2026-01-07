import React, { useState, useEffect } from 'react';
import { User, Phone, Heart, FileText, Save, Edit2 } from 'lucide-react';
import { clsx } from 'clsx';
import PropTypes from 'prop-types';
import { getEmergencyProfile, saveEmergencyProfile } from '../utils/db';

// InputField component moved outside to prevent recreation on each render
const InputField = ({ icon: Icon, label, name, type = "text", placeholder, isEditing, value, onChange }) => (
  <div className="space-y-1">
    <label className="text-xs font-medium text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
      <Icon className="w-3.5 h-3.5" />
      {label}
    </label>
    {isEditing ? (
      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full bg-gray-800/50 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500/50 transition-all placeholder:text-gray-600"
      />
    ) : (
      <div className="w-full bg-gray-800/30 border border-gray-800 rounded-lg px-4 py-2.5 text-gray-200 min-h-[46px] flex items-center">
        {value || <span className="text-gray-600 italic">Not set</span>}
      </div>
    )}
  </div>
);

InputField.propTypes = {
  icon: PropTypes.elementType.isRequired,
  label: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
  type: PropTypes.string,
  placeholder: PropTypes.string,
  isEditing: PropTypes.bool.isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired
};

const EmergencyProfile = () => {
  const [isEditing, setIsEditing] = useState(false);
  const [profile, setProfile] = useState({
    name: '',
    bloodGroup: '',
    emergencyContact: '',
    medicalFlags: ''
  });

  // Load profile on mount
  useEffect(() => {
    const loadProfile = async () => {
      try {
        const data = await getEmergencyProfile();
        if (data) {
          setProfile({
            name: data.name || '',
            bloodGroup: data.bloodGroup || '',
            emergencyContact: data.emergencyContact || '',
            medicalFlags: data.medicalFlags || ''
          });
          console.log('Emergency profile loaded from IndexedDB:', data);
        }
      } catch (error) {
        console.error('Error loading emergency profile:', error);
      }
    };
    loadProfile();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setProfile(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    try {
      await saveEmergencyProfile(profile);
      console.log('Emergency profile saved to IndexedDB:', profile);
      setIsEditing(false);
    } catch (error) {
      console.error('Error saving emergency profile:', error);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto bg-gray-900/50 backdrop-blur-sm border border-gray-800 rounded-2xl p-6 shadow-xl">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <FileText className="w-5 h-5 text-red-500" />
          Emergency Profile
        </h2>
        <button
          onClick={() => isEditing ? handleSave() : setIsEditing(true)}
          className={clsx(
            "p-2 rounded-lg transition-colors",
            isEditing 
              ? "bg-green-500/10 text-green-500 hover:bg-green-500/20" 
              : "bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white"
          )}
        >
          {isEditing ? <Save className="w-5 h-5" /> : <Edit2 className="w-5 h-5" />}
        </button>
      </div>

      <div className="space-y-4">
        <InputField 
          icon={User} 
          label="Full Name" 
          name="name" 
          placeholder="John Doe"
          isEditing={isEditing}
          value={profile.name}
          onChange={handleChange}
        />
        
        <div className="grid grid-cols-2 gap-4">
          <InputField 
            icon={Heart} 
            label="Blood Group" 
            name="bloodGroup" 
            placeholder="O+"
            isEditing={isEditing}
            value={profile.bloodGroup}
            onChange={handleChange}
          />
          <InputField 
            icon={Phone} 
            label="Emergency Contact" 
            name="emergencyContact" 
            type="tel" 
            placeholder="+1 234 567 8900"
            isEditing={isEditing}
            value={profile.emergencyContact}
            onChange={handleChange}
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5" />
            Medical Flags / Allergies
          </label>
          {isEditing ? (
            <textarea
              name="medicalFlags"
              value={profile.medicalFlags}
              onChange={handleChange}
              placeholder="Diabetes, Penicillin Allergy, etc."
              rows={3}
              className="w-full bg-gray-800/50 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500/50 transition-all placeholder:text-gray-600 resize-none"
            />
          ) : (
            <div className="w-full bg-gray-800/30 border border-gray-800 rounded-lg px-4 py-2.5 text-gray-200 min-h-[86px] whitespace-pre-wrap">
              {profile.medicalFlags || <span className="text-gray-600 italic">None listed</span>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EmergencyProfile;
