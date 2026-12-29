import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
    },
    emailVerified: {
      type: Boolean,
      default: function() {
        return this.status === 'Active';
      },
    },
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
    },
    // Sign-in is email/phone OTP or SSO; a password is optional and only used by the
    // legacy password endpoints while AUTH_PASSWORD_ENABLED is on.
    password: {
      type: String,
      required: function() {
        return this.status === 'Active' && this.credentialStatus === 'INITIALIZED';
      },
    },
    credentialStatus: {
      type: String,
      enum: ['NOT_INITIALIZED', 'INITIALIZED'],
      default: function() {
        return this.password ? 'INITIALIZED' : 'NOT_INITIALIZED';
      },
    },
    appAccessStatus: {
      type: String,
      enum: ['NOT_YET_ACCESSED', 'ACCESSED'],
      default: 'NOT_YET_ACCESSED',
    },
    lastAccessedAt: {
      type: Date,
      default: null,
    },
    lastActiveOrgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
    },
    status: {
      type: String,
      enum: ['Pending Verification', 'Active', 'Suspended', 'Blocked', 'Deleted'],
      default: 'Pending Verification',
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    privacyPolicyAcceptedAt: {
      type: Date,
      default: null,
    },
    name: {
      type: String,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      set: (v) => (v === null || v === '' ? undefined : v),
    },
    phoneVerified: {
      type: Boolean,
      default: false,
    },
    notificationPreferences: {
      email: { type: Boolean, default: true },
      sms: { type: Boolean, default: true },
      push: { type: Boolean, default: true },
    },
    avatar: {
      type: String,
      trim: true,
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    work: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    hometown: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },

    // --- LEGACY BACKWARD-COMPATIBILITY FIELDS ---
    // NOTE (GAP-04): The canonical source of truth for multi-tenant gated community data is OrgMembership
    // (OrgMembership.roleIds, OrgMembership.units, OrgMembership.residentType, OrgMembership.status).
    // The root fields below are maintained strictly as backward-compatible caches for legacy single-tenant
    // consumers, directory queries, and older clients. They MUST NOT be used for multi-tenant authorization.
    villaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Villa',
      default: null,
    },
    residencyType: {
      type: String,
      default: 'None',
    },
    roles: {
      type: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Role',
        index: true,
      }],
      default: [],
    },
    // Directory Privacy Settings
    // Whether other residents may see this person's name, phone and email. Off until they say yes;
    // security and community admins always see them.
    shareProfileInDirectory: {
      type: Boolean,
      default: false,
    },
    showPhoneInDirectory: {
      type: Boolean,
      default: true,
    },
    allowDirectoryMessages: {
      type: Boolean,
      default: true,
    },
    allowIntercomCalls: {
      type: Boolean,
      default: true,
    },
    hideFromDirectory: {
      type: Boolean,
      default: false,
    },
    interests: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index(
  { phone: 1 },
  {
    unique: true,
    partialFilterExpression: { phone: { $type: 'string', $gt: '' } },
  }
);

// A user has proven who they are when either channel was verified. Phone-OTP signups and phone invite
// acceptance set phoneVerified (not emailVerified), so only blocking on emailVerified === false locked
// those otherwise-active users out of every authenticated API with "Email verification required".
export const isUserContactVerified = (user) => Boolean(user && (user.emailVerified !== false || user.phoneVerified === true));
export const isUserEmailVerified = (user) => Boolean(user && (user.emailVerified === true || (user.emailVerified !== false && user.status === 'Active')));
export const User = mongoose.models.User || mongoose.model('User', userSchema);
export default User;
