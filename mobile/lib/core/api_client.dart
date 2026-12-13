import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

class ApiException implements Exception {
  final String code;
  final String message;
  ApiException(this.code, this.message);

  @override
  String toString() => message;
}

class ApiClient {
  static const String defaultBaseUrl = String.fromEnvironment(
    'KANAKU_API_BASE_URL',
    defaultValue: 'http://10.0.2.2:8080/api/v1',
  );

  final String baseUrl;
  final FlutterSecureStorage storage;

  ApiClient({this.baseUrl = defaultBaseUrl, FlutterSecureStorage? storage})
      : storage = storage ?? const FlutterSecureStorage();

  Future<String?> getAccessToken() => storage.read(key: 'access_token');
  Future<String?> getRefreshToken() => storage.read(key: 'refresh_token');

  Future<void> saveTokens(String access, String refresh) async {
    await storage.write(key: 'access_token', value: access);
    await storage.write(key: 'refresh_token', value: refresh);
  }

  Future<void> clearTokens() async {
    await storage.delete(key: 'access_token');
    await storage.delete(key: 'refresh_token');
  }

  Future<dynamic> get(String path) => _request('GET', path);
  Future<dynamic> post(String path, [Map<String, dynamic>? body]) =>
      _request('POST', path, body: body);
  Future<dynamic> put(String path, [Map<String, dynamic>? body]) =>
      _request('PUT', path, body: body);
  Future<dynamic> delete(String path) => _request('DELETE', path);

  Future<dynamic> _request(String method, String path,
      {Map<String, dynamic>? body, bool retry = true}) async {
    final token = await getAccessToken();
    final headers = <String, String>{'Content-Type': 'application/json'};
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }

    final uri = Uri.parse('$baseUrl$path');
    late http.Response res;
    if (method == 'GET') {
      res = await http.get(uri, headers: headers);
    } else if (method == 'POST') {
      res = await http.post(uri, headers: headers, body: jsonEncode(body ?? {}));
    } else if (method == 'PUT') {
      res = await http.put(uri, headers: headers, body: jsonEncode(body ?? {}));
    } else if (method == 'DELETE') {
      res = await http.delete(uri, headers: headers);
    } else {
      throw ApiException('UNSUPPORTED', 'Unsupported HTTP method $method');
    }

    if (res.statusCode == 401 && retry) {
      final refreshed = await _tryRefresh();
      if (refreshed) {
        return _request(method, path, body: body, retry: false);
      }
    }

    final decoded = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode < 200 || res.statusCode >= 300 || decoded['success'] != true) {
      final err = decoded['error'] as Map<String, dynamic>?;
      throw ApiException(
        err?['code']?.toString() ?? 'ERROR',
        err?['message']?.toString() ?? 'Request failed (${res.statusCode})',
      );
    }
    return decoded['data'];
  }

  Future<bool> _tryRefresh() async {
    final rt = await getRefreshToken();
    if (rt == null || rt.isEmpty) return false;
    final res = await http.post(
      Uri.parse('$baseUrl/auth/refresh'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'refreshToken': rt}),
    );
    if (res.statusCode != 200) {
      await clearTokens();
      return false;
    }
    final decoded = jsonDecode(res.body) as Map<String, dynamic>;
    if (decoded['success'] != true || decoded['data'] == null) {
      await clearTokens();
      return false;
    }
    final data = decoded['data'] as Map<String, dynamic>;
    await saveTokens(data['accessToken'] as String, data['refreshToken'] as String);
    return true;
  }
}
