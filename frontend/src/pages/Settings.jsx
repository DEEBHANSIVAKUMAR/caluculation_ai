import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import Card, { CardHeader, CardBody } from '../components/common/Card';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Badge from '../components/common/Badge';
import { User, Bell, Palette, Globe, Shield, Key, Save, Moon, Sun, Monitor, CheckCircle } from 'lucide-react';
import clsx from 'clsx';

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(50),
  email: z.string().email('Invalid email address'),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

const preferencesSchema = z.object({
  units: z.enum(['metric', 'imperial']),
  language: z.string(),
  theme: z.enum(['light', 'dark', 'system']),
  learningMode: z.boolean(),
});

export default function Settings() {
  const { user, updateProfile, changePassword } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');
  const [saving, setSaving] = useState(false);

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || '',
      email: user?.email || '',
    },
  });

  const passwordForm = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const preferencesForm = useForm({
    resolver: zodResolver(preferencesSchema),
    defaultValues: {
      units: user?.preferences?.units || 'metric',
      language: user?.preferences?.language || 'en',
      theme: user?.preferences?.theme || 'system',
      learningMode: user?.preferences?.learningMode ?? true,
    },
  });

  const handleProfileSubmit = async (data) => {
    setSaving(true);
    try {
      await updateProfile(data);
      toast.success('Profile updated successfully');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (data) => {
    setSaving(true);
    try {
      await changePassword(data.currentPassword, data.newPassword);
      toast.success('Password changed successfully');
      passwordForm.reset();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to change password');
    } finally {
      setSaving(false);
    }
  };

  const handlePreferencesSubmit = async (data) => {
    setSaving(true);
    try {
      await updateProfile({ preferences: data });
      toast.success('Preferences saved');
    } catch (error) {
      toast.error('Failed to save preferences');
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'preferences', label: 'Preferences', icon: Palette },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'notifications', label: 'Notifications', icon: Bell },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-secondary-900">Settings</h1>
        <p className="text-secondary-600 mt-1">Manage your account settings and preferences</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-6">
        <Card className="w-full sm:w-64 flex-shrink-0">
          <CardBody className="p-2">
            <nav className="space-y-1" aria-label="Settings tabs">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={clsx(
                      'w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors',
                      activeTab === tab.id
                        ? 'bg-primary-50 text-primary-700'
                        : 'text-secondary-600 hover:bg-secondary-100 hover:text-secondary-900'
                    )}
                    aria-current={activeTab === tab.id ? 'page' : undefined}
                  >
                    <Icon className="w-5 h-5 flex-shrink-0" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </CardBody>
        </Card>

        <div className="flex-1">
          {activeTab === 'profile' && (
            <Card>
              <CardHeader>
                <h2 className="font-semibold text-secondary-900">Profile Information</h2>
                <p className="text-sm text-secondary-500 mt-1">Update your personal information</p>
              </CardHeader>
              <CardBody>
                <form onSubmit={profileForm.handleSubmit(handleProfileSubmit)} className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Full Name"
                      error={profileForm.formState.errors.name?.message}
                      {...profileForm.register('name')}
                    />
                    <Input
                      label="Email"
                      type="email"
                      error={profileForm.formState.errors.email?.message}
                      {...profileForm.register('email')}
                    />
                  </div>
                  <div className="flex justify-end">
                    <Button type="submit" loading={saving} leftIcon={<Save className="w-4 h-4" />}>
                      Save Changes
                    </Button>
                  </div>
                </form>
              </CardBody>
            </Card>
          )}

          {activeTab === 'preferences' && (
            <Card>
              <CardHeader>
                <h2 className="font-semibold text-secondary-900">Preferences</h2>
                <p className="text-sm text-secondary-500 mt-1">Customize your experience</p>
              </CardHeader>
              <CardBody>
                <form onSubmit={preferencesForm.handleSubmit(handlePreferencesSubmit)} className="space-y-6">
                  <div>
                    <label className="label">Measurement Units</label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {['metric', 'imperial'].map((unit) => (
                        <label
                          key={unit}
                          className={clsx(
                            'relative cursor-pointer rounded-lg border-2 p-4 transition-all',
                            preferencesForm.watch('units') === unit
                              ? 'border-primary-500 bg-primary-50'
                              : 'border-secondary-200 hover:border-secondary-300'
                          )}
                        >
                          <input
                            type="radio"
                            value={unit}
                            {...preferencesForm.register('units')}
                            className="sr-only"
                          />
                          <div className="font-medium text-secondary-900 capitalize">{unit}</div>
                          <div className="text-sm text-secondary-500 mt-1">
                            {unit === 'metric' ? 'Meters, kilometers, hectares' : 'Feet, yards, acres'}
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="label">Theme</label>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {['light', 'dark', 'system'].map((theme) => (
                        <label
                          key={theme}
                          className={clsx(
                            'relative cursor-pointer rounded-lg border-2 p-4 text-center transition-all',
                            preferencesForm.watch('theme') === theme
                              ? 'border-primary-500 bg-primary-50'
                              : 'border-secondary-200 hover:border-secondary-300'
                          )}
                        >
                          <input
                            type="radio"
                            value={theme}
                            {...preferencesForm.register('theme')}
                            className="sr-only"
                          />
                          <div className="flex items-center justify-center gap-2 mb-2">
                            {theme === 'light' && <Sun className="w-6 h-6" />}
                            {theme === 'dark' && <Moon className="w-6 h-6" />}
                            {theme === 'system' && <Monitor className="w-6 h-6" />}
                          </div>
                          <div className="font-medium text-secondary-900 capitalize">{theme}</div>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="label">Language</label>
                    <Input
                      type="select"
                      {...preferencesForm.register('language')}
                    >
                      <option value="en">English</option>
                      <option value="es">Spanish</option>
                      <option value="fr">French</option>
                      <option value="de">German</option>
                      <option value="hi">Hindi</option>
                    </Input>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-secondary-50 rounded-lg">
                    <div>
                      <p className="font-medium text-secondary-900">Learning Mode</p>
                      <p className="text-sm text-secondary-500">Show step-by-step mathematical explanations</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        {...preferencesForm.register('learningMode')}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-secondary-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
                    </label>
                  </div>

                  <div className="flex justify-end">
                    <Button type="submit" loading={saving} leftIcon={<Save className="w-4 h-4" />}>
                      Save Preferences
                    </Button>
                  </div>
                </form>
              </CardBody>
            </Card>
          )}

          {activeTab === 'security' && (
            <Card>
              <CardHeader>
                <h2 className="font-semibold text-secondary-900">Security</h2>
                <p className="text-sm text-secondary-500 mt-1">Change your password</p>
              </CardHeader>
              <CardBody>
                <form onSubmit={passwordForm.handleSubmit(handlePasswordSubmit)} className="space-y-6">
                  <Input
                    label="Current Password"
                    type="password"
                    error={passwordForm.formState.errors.currentPassword?.message}
                    {...passwordForm.register('currentPassword')}
                    autoComplete="current-password"
                  />
                  <Input
                    label="New Password"
                    type="password"
                    error={passwordForm.formState.errors.newPassword?.message}
                    {...passwordForm.register('newPassword')}
                    autoComplete="new-password"
                    hint="At least 8 characters"
                  />
                  <Input
                    label="Confirm New Password"
                    type="password"
                    error={passwordForm.formState.errors.confirmPassword?.message}
                    {...passwordForm.register('confirmPassword')}
                    autoComplete="new-password"
                  />
                  <div className="flex justify-end">
                    <Button type="submit" loading={saving} variant="danger" leftIcon={<Key className="w-4 h-4" />}>
                      Change Password
                    </Button>
                  </div>
                </form>

                <div className="mt-8 pt-6 border-t border-secondary-200">
                  <h3 className="font-medium text-secondary-900 mb-4">Account Security</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 bg-secondary-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center">
                          <Shield className="w-5 h-5 text-primary-600" />
                        </div>
                        <div>
                          <p className="font-medium text-secondary-900">Two-Factor Authentication</p>
                          <p className="text-sm text-secondary-500">Add an extra layer of security</p>
                        </div>
                      </div>
                      <Button variant="outline" size="sm">Enable</Button>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-secondary-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-success-100 flex items-center justify-center">
                          <CheckCircle className="w-5 h-5 text-success-600" />
                        </div>
                        <div>
                          <p className="font-medium text-secondary-900">Email Verified</p>
                          <p className="text-sm text-secondary-500">Your email is verified</p>
                        </div>
                      </div>
                      <Badge variant="success">Verified</Badge>
                    </div>
                  </div>
                </div>
              </CardBody>
            </Card>
          )}

          {activeTab === 'notifications' && (
            <Card>
              <CardHeader>
                <h2 className="font-semibold text-secondary-900">Notifications</h2>
                <p className="text-sm text-secondary-500 mt-1">Manage notification preferences</p>
              </CardHeader>
              <CardBody>
                <div className="space-y-4">
                  {[
                    { id: 'email', label: 'Email Notifications', desc: 'Receive updates via email', enabled: true },
                    { id: 'push', label: 'Push Notifications', desc: 'Receive browser notifications', enabled: false },
                    { id: 'calculations', label: 'Calculation Complete', desc: 'Notify when calculations finish', enabled: true },
                    { id: 'sharing', label: 'Project Sharing', desc: 'Notify when projects are shared with you', enabled: true },
                    { id: 'weekly', label: 'Weekly Digest', desc: 'Receive weekly summary of your projects', enabled: false },
                  ].map((notification) => (
                    <div key={notification.id} className="flex items-center justify-between p-4 bg-secondary-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center">
                          <Bell className="w-5 h-5 text-primary-600" />
                        </div>
                        <div>
                          <p className="font-medium text-secondary-900">{notification.label}</p>
                          <p className="text-sm text-secondary-500">{notification.desc}</p>
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          defaultChecked={notification.enabled}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-secondary-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
                      </label>
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}