import React from 'react';
import Input from '@/components/ui/Input'; // Adjust path as needed
import Select from '@/components/ui/Select'; // Adjust path as needed
import Checkbox from '@/components/ui/Checkbox'; // Adjust path as needed
import Button from '@/components/ui/Button'; // Adjust path as needed

const SettingsPage: React.FC = () => {
  // Example options
  const notificationOptions = [
    { value: 'email', label: 'Email Notifications' },
    { value: 'push', label: 'Push Notifications' },
    { value: 'none', label: 'No Notifications' },
  ];

  const themeOptions = [
    { value: 'light', label: 'Light Mode' },
    { value: 'dark', label: 'Dark Mode (Coming Soon!)', disabled: true },
    { value: 'system', label: 'System Preference' },
  ];

  return (
    <div className="p-4 md:p-6 space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">Settings</h1>

      <div className="bg-white p-6 rounded-lg shadow space-y-6">
        <h2 className="text-lg font-medium text-gray-900 border-b pb-3 mb-4">Profile Settings</h2>
        <Input label="Full Name" placeholder="Your Name" defaultValue="Demo User" />
        <Input label="Email Address" type="email" placeholder="your.email@example.com" defaultValue="demo@example.com" disabled />
        <Button variant="secondary" size="sm">Change Password</Button>
      </div>

       <div className="bg-white p-6 rounded-lg shadow space-y-6">
        <h2 className="text-lg font-medium text-gray-900 border-b pb-3 mb-4">Notification Preferences</h2>
         <Select
            label="Notification Method"
            options={notificationOptions}
            value={'email'} // Example default
            onChange={(value) => console.log('Notification pref:', value)}
         />
         <Checkbox label="Receive weekly progress reports" defaultChecked />
         <Checkbox label="Notify me about new features" />
      </div>

       <div className="bg-white p-6 rounded-lg shadow space-y-6">
        <h2 className="text-lg font-medium text-gray-900 border-b pb-3 mb-4">Appearance</h2>
         <Select
            label="Theme"
            options={themeOptions}
            value={'light'} // Example default
            onChange={(value) => console.log('Theme pref:', value)}
         />
      </div>

       <div className="flex justify-end pt-4">
         <Button variant="primary" size="md">Save Settings</Button>
       </div>
    </div>
  );
};

export default SettingsPage;