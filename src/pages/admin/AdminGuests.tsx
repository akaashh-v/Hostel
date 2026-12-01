import React, { useState, useEffect } from 'react';
import {
  UserCheck,
  Search,
  UserPlus,
  CheckCircle2,
  XCircle,
  Edit2,
  Eye,
  X,
  Trash2
} from 'lucide-react';
import { Student } from '../../types';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useRealtime } from '../../context/RealtimeContext';

export const AdminGuests: React.FC = () => {
  const [guests, setGuests] = useState<Student[]>([]);
  const [search, setSearch] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Add/Edit Modal
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingGuest, setEditingGuest] = useState<Student | null>(null);
  const [fullName, setFullName] = useState<string>('');
  const [phoneNumber, setPhoneNumber] = useState<string>('');

  // Profile Drawer
  const [profileData, setProfileData] = useState<any>(null);
  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(false);

  // Delete Confirmation
  const [deletingGuest, setDeletingGuest] = useState<Student | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const { success, error } = useToast();
  const { subscribe } = useRealtime();

  const loadGuests = async (showLoading: boolean = true) => {
    if (showLoading) setIsLoading(true);
    try {
      const data = await api.getStudents(search);
      setGuests((data || []).filter((s: Student) => s.is_guest));
    } catch (err) {
      console.error(err);
    } finally {
      if (showLoading) setIsLoading(false);
    }
  };

  useEffect(() => {
    loadGuests();
  }, [search]);

  useEffect(() => {
    const unsub = subscribe(e => {
      if (
        e.type === 'STUDENT_CREATED' ||
        e.type === 'STUDENT_UPDATED' ||
        e.type === 'STUDENT_DELETED'
      ) {
        loadGuests(false);
      }
    });
    return () => unsub();
  }, [subscribe, search]);

  const openAddModal = () => {
    setEditingGuest(null);
    setFullName('');
    setPhoneNumber('');
    setIsModalOpen(true);
  };

  const openEditModal = (guest: Student) => {
    setEditingGuest(guest);
    setFullName(guest.full_name);
    setPhoneNumber(guest.phone_number);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phoneNumber.replace(/\D/g, '').slice(0, 10);
    if (!fullName.trim() || fullName.trim().length < 2) {
      error('Please enter full name (minimum 2 characters).');
      return;
    }
    if (!/^\d{10}$/.test(cleanPhone)) {
      error('Please enter a valid 10-digit phone number.');
      return;
    }

    try {
      if (editingGuest) {
        await api.updateStudent(editingGuest.id, {
          full_name: fullName.trim(),
          phone_number: cleanPhone
        });
        success('Guest details updated');
      } else {
        await api.guestLogin(cleanPhone, fullName.trim());
        success('Guest added & stored for fast login');
      }
      setIsModalOpen(false);
      loadGuests();
    } catch (err: any) {
      error(err.message || 'Operation failed');
    }
  };

  const handleToggleStatus = async (guest: Student) => {
    const newStatus = guest.status === 'ACTIVE' ? 'DEACTIVATED' : 'ACTIVE';
    try {
      await api.updateStudent(guest.id, { status: newStatus });
      success(`Guest ${newStatus === 'ACTIVE' ? 'activated' : 'deactivated'}`);
      loadGuests();
    } catch (err: any) {
      error(err.message || 'Failed to update status');
    }
  };

  const handleViewProfile = async (id: string) => {
    try {
      const data = await api.getStudentProfile(id);
      setProfileData(data);
      setIsProfileOpen(true);
    } catch (err: any) {
      error(err.message || 'Failed to fetch guest profile');
    }
  };

  const handleDeleteGuest = async () => {
    if (!deletingGuest) return;
    setIsDeleting(true);
    try {
      await api.deleteStudent(deletingGuest.id);
      success(`${deletingGuest.full_name} has been removed`);
      setDeletingGuest(null);
      loadGuests();
    } catch (err: any) {
      error(err.message || 'Failed to delete guest');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Guest Management</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage walk-in guests, stored phone numbers, meal logs, and access status
          </p>
        </div>

        <button
          onClick={openAddModal}
          style={{ backgroundColor: '#0D9488', color: '#FFFFFF' }}
          className="px-4 py-2.5 bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-md shadow-[#0D9488]/20 self-start cursor-pointer"
        >
          <UserPlus className="w-4 h-4 text-white" />
          <span>Add Guest</span>
        </button>
      </div>

      {/* Search Input */}
      <div className="relative max-w-sm">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="Search guest by name or phone..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-forest-900 bg-white"
        />
      </div>

      {/* Guests Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-bold text-sm text-slate-900">Registered Guests ({guests.length})</h2>
          <span className="text-xs text-slate-400 font-mono">Real-time sync</span>
        </div>

        {isLoading ? (
          <div className="py-20 text-center text-xs text-slate-400">Loading guest directory...</div>
        ) : guests.length === 0 ? (
          <div className="py-20 text-center">
            <UserCheck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-600">No guests found</p>
            <p className="text-xs text-slate-400 mt-1">Guests who sign in via Guest Login will appear here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Guest Name</th>
                  <th className="py-3 px-4">Phone Number</th>
                  <th className="py-3 px-4 font-mono">First Check-In</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {guests.map(guest => (
                  <tr key={guest.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      <div className="flex items-center gap-2">
                        <span>{guest.full_name}</span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                          GUEST
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-600">{guest.phone_number}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-500">
                      {new Date(guest.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded ${
                          guest.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {guest.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleViewProfile(guest.id)}
                          title="View Meals & Bill"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => openEditModal(guest)}
                          title="Edit Details"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(guest)}
                          title={guest.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                          className={`p-1.5 rounded-lg transition-colors ${
                            guest.status === 'ACTIVE'
                              ? 'text-red-500 hover:bg-red-50'
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                        >
                          {guest.status === 'ACTIVE' ? (
                            <XCircle className="w-3.5 h-3.5" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          onClick={() => setDeletingGuest(guest)}
                          title="Delete Guest"
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Guest Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base">
                {editingGuest ? 'Edit Guest Details' : 'Add New Guest'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Guest Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rahul Verma"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-forest-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  10-Digit Phone Number
                </label>
                <input
                  type="tel"
                  required
                  inputMode="numeric"
                  maxLength={10}
                  pattern="[0-9]{10}"
                  placeholder="10-digit number"
                  value={phoneNumber}
                  onChange={e => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-forest-900 font-mono"
                />
              </div>

              <div className="flex gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ backgroundColor: '#0D9488', color: '#FFFFFF' }}
                  className="flex-1 py-2.5 text-xs font-bold bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-xl transition-all shadow-md shadow-[#0D9488]/20 cursor-pointer"
                >
                  {editingGuest ? 'Save Changes' : 'Save Guest'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Guest Profile & Meals Modal */}
      {isProfileOpen && profileData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold">
                  {profileData.student.full_name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">{profileData.student.full_name}</h3>
                  <p className="text-xs text-slate-500 font-mono">{profileData.student.phone_number}</p>
                </div>
              </div>
              <button
                onClick={() => setIsProfileOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 my-4">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 text-center">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Month Meals</p>
                <p className="text-lg font-black text-slate-900">{profileData.current_month_bill?.total_meals || 0}</p>
              </div>
              <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-100 text-center">
                <p className="text-[10px] text-emerald-700 uppercase font-semibold">Paid</p>
                <p className="text-lg font-black text-emerald-800 font-mono">
                  ₹{(profileData.current_month_bill?.paid_amount || 0).toFixed(0)}
                </p>
              </div>
              <div className="p-3 bg-amber-50 rounded-2xl border border-amber-100 text-center">
                <p className="text-[10px] text-amber-700 uppercase font-semibold">Balance</p>
                <p className="text-lg font-black text-amber-800 font-mono">
                  ₹{(profileData.current_month_bill?.balance_amount || 0).toFixed(0)}
                </p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Recent Meal Collections
              </h4>
              {profileData.collections?.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">No meal collections recorded.</p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {profileData.collections?.slice(0, 10).map((c: any) => (
                    <div key={c.id} className="flex items-center justify-between text-xs p-2 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="font-semibold text-slate-800">{c.meal_type}</span>
                      <span className="font-mono text-slate-500">{c.collection_date}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingGuest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl border border-slate-100">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-3 border border-red-200">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Delete Guest?</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Are you sure you want to permanently remove <strong>{deletingGuest.full_name}</strong> ({deletingGuest.phone_number})?
            </p>
            <div className="flex gap-3 mt-5">
              <button
                type="button"
                onClick={() => setDeletingGuest(null)}
                disabled={isDeleting}
                className="flex-1 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteGuest}
                disabled={isDeleting}
                className="flex-1 py-2.5 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-xl transition-all shadow-md shadow-red-600/20 disabled:opacity-50"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
