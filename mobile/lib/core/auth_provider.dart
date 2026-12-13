import 'package:flutter/foundation.dart';
import 'api_client.dart';

class AuthProvider extends ChangeNotifier {
  final ApiClient api;

  bool loading = false;
  bool authenticated = false;
  Map<String, dynamic>? user;
  String? error;

  AuthProvider(this.api);

  Future<void> restoreSession() async {
    loading = true;
    notifyListeners();
    try {
      final token = await api.getAccessToken();
      if (token != null && token.isNotEmpty) {
        user = await api.get('/auth/me') as Map<String, dynamic>;
        authenticated = true;
      }
    } catch (_) {
      authenticated = false;
      user = null;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<String?> sendOtp(String phone) async {
    error = null;
    notifyListeners();
    try {
      final res = await api.post('/auth/otp/send', {
        'phone': phone,
        'realm': 'user',
        'purpose': 'login',
      }) as Map<String, dynamic>;
      return res['devOtp']?.toString();
    } catch (e) {
      error = e.toString();
      notifyListeners();
      return null;
    }
  }

  Future<bool> verifyOtp(String phone, String otp) async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      final res = await api.post('/auth/otp/verify', {
        'phone': phone,
        'otp': otp,
        'realm': 'user',
      }) as Map<String, dynamic>;
      await api.saveTokens(res['accessToken'] as String, res['refreshToken'] as String);
      user = res['user'] as Map<String, dynamic>;
      authenticated = true;
      return true;
    } catch (e) {
      error = e.toString();
      return false;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<bool> staffLogin(String email, String password) async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      final res = await api.post('/auth/staff/login', {
        'email': email,
        'password': password,
      }) as Map<String, dynamic>;
      await api.saveTokens(res['accessToken'] as String, res['refreshToken'] as String);
      user = res['user'] as Map<String, dynamic>;
      authenticated = true;
      return true;
    } catch (e) {
      error = e.toString();
      return false;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    try {
      final rt = await api.getRefreshToken();
      await api.post('/auth/logout', {'refreshToken': rt});
    } catch (_) {}
    await api.clearTokens();
    authenticated = false;
    user = null;
    notifyListeners();
  }
}
