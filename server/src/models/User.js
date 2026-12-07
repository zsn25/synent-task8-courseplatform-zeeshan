import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    isDemo: { type: Boolean, default: false },
    isVerified: { type: Boolean, default: false },
    verifyTokenHash: { type: String, index: true },
    verifyTokenExpires: Date,
    resetTokenHash: { type: String, index: true },
    resetTokenExpires: Date,
  },
  { timestamps: true }
);

/** Safe public shape — never leaks hashes or tokens. */
userSchema.methods.toPublic = function toPublic() {
  return { id: this._id.toString(), name: this.name, email: this.email, role: this.role, isDemo: this.isDemo };
};

export const User = mongoose.models.User ?? mongoose.model('User', userSchema);
