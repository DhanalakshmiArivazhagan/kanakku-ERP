import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/auth_provider.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> with SingleTickerProviderStateMixin {
  late final TabController _tabs = TabController(length: 2, vsync: this);
  final _phoneCtrl = TextEditingController();
  final _otpCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  bool _otpSent = false;
  String? _devOtpHint;

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 24),
              const Text('KANAKU ERP',
                  style: TextStyle(fontSize: 28, fontWeight: FontWeight.w900, color: Colors.white)),
              const SizedBox(height: 4),
              const Text('Fishing Business Management',
                  style: TextStyle(color: Color(0xFF00B4A6), fontWeight: FontWeight.w600)),
              const SizedBox(height: 24),
              TabBar(
                controller: _tabs,
                tabs: const [Tab(text: 'Owner OTP'), Tab(text: 'Staff Login')],
              ),
              const SizedBox(height: 24),
              if (auth.error != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Text(auth.error!, style: const TextStyle(color: Color(0xFFFFD166))),
                ),
              Expanded(
                child: TabBarView(
                  controller: _tabs,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        TextField(
                          controller: _phoneCtrl,
                          keyboardType: TextInputType.phone,
                          decoration: const InputDecoration(
                            labelText: '10-digit Mobile Number',
                            border: OutlineInputBorder(),
                          ),
                        ),
                        const SizedBox(height: 16),
                        if (_otpSent) ...[
                          TextField(
                            controller: _otpCtrl,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(
                              labelText: '6-digit OTP',
                              border: OutlineInputBorder(),
                            ),
                          ),
                          if (_devOtpHint != null)
                            Padding(
                              padding: const EdgeInsets.only(top: 8),
                              child: Text('Test OTP: $_devOtpHint',
                                  style: const TextStyle(color: Color(0xFF00B4A6), fontSize: 12)),
                            ),
                          const SizedBox(height: 16),
                          ElevatedButton(
                            onPressed: auth.loading
                                ? null
                                : () => auth.verifyOtp(_phoneCtrl.text.trim(), _otpCtrl.text.trim()),
                            child: const Text('Verify & Sign In'),
                          ),
                        ] else
                          ElevatedButton(
                            onPressed: auth.loading
                                ? null
                                : () async {
                                    final hint = await auth.sendOtp(_phoneCtrl.text.trim());
                                    if (mounted && auth.error == null) {
                                      setState(() {
                                        _otpSent = true;
                                        _devOtpHint = hint;
                                      });
                                    }
                                  },
                            child: const Text('Send OTP'),
                          ),
                      ],
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        TextField(
                          controller: _emailCtrl,
                          keyboardType: TextInputType.emailAddress,
                          decoration: const InputDecoration(
                            labelText: 'Staff Email',
                            border: OutlineInputBorder(),
                          ),
                        ),
                        const SizedBox(height: 16),
                        TextField(
                          controller: _passCtrl,
                          obscureText: true,
                          decoration: const InputDecoration(
                            labelText: 'Password',
                            border: OutlineInputBorder(),
                          ),
                        ),
                        const SizedBox(height: 16),
                        ElevatedButton(
                          onPressed: auth.loading
                              ? null
                              : () => auth.staffLogin(_emailCtrl.text.trim(), _passCtrl.text),
                          child: const Text('Sign In as Staff'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
