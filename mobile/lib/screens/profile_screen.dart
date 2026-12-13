import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/api_client.dart';
import '../core/auth_provider.dart';

class ProfileScreen extends StatefulWidget {
  final VoidCallback onVesselAdded;
  const ProfileScreen({super.key, required this.onVesselAdded});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  Map<String, dynamic>? _subAccount;
  bool _loadingSub = true;

  @override
  void initState() {
    super.initState();
    _loadSub();
  }

  Future<void> _loadSub() async {
    try {
      final api = context.read<ApiClient>();
      final acc = await api.get('/subscriptions/account') as Map<String, dynamic>;
      if (mounted) setState(() => _subAccount = acc);
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loadingSub = false);
    }
  }

  Future<void> _editProfile(AuthProvider auth) async {
    final nameCtrl = TextEditingController(text: auth.user?['displayName']?.toString() ?? '');
    final emailCtrl = TextEditingController(text: auth.user?['email']?.toString() ?? '');
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Edit Profile'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Display Name')),
            TextField(controller: emailCtrl, decoration: const InputDecoration(labelText: 'Email')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Save')),
        ],
      ),
    );
    if (ok != true) return;
    try {
      final api = context.read<ApiClient>();
      await api.put('/auth/me', {
        'displayName': nameCtrl.text.trim(),
        'email': emailCtrl.text.trim(),
      });
      await auth.restoreSession();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  Future<void> _addVessel() async {
    final nameCtrl = TextEditingController();
    final regCtrl = TextEditingController();
    String category = 'BOAT';
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModal) => AlertDialog(
          title: const Text('Add Vessel'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Vessel Name')),
              TextField(controller: regCtrl, decoration: const InputDecoration(labelText: 'Registration Number')),
              DropdownButtonFormField<String>(
                value: category,
                items: const [
                  DropdownMenuItem(value: 'BOAT', child: Text('BOAT')),
                  DropdownMenuItem(value: 'VALLAM', child: Text('VALLAM')),
                ],
                onChanged: (v) => setModal(() => category = v ?? 'BOAT'),
                decoration: const InputDecoration(labelText: 'Category'),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Create')),
          ],
        ),
      ),
    );
    if (ok != true || nameCtrl.text.trim().isEmpty) return;
    try {
      final api = context.read<ApiClient>();
      await api.post('/vessels', {
        'name': nameCtrl.text.trim(),
        'displayName': nameCtrl.text.trim(),
        'category': category,
        'regNumber': regCtrl.text.trim(),
      });
      widget.onVesselAdded();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final user = auth.user;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: ListTile(
            leading: const CircleAvatar(child: Icon(Icons.person)),
            title: Text(user?['displayName']?.toString() ?? 'KANAKU User'),
            subtitle: Text('${user?['phone'] ?? user?['email'] ?? ''}\nRoles: ${(user?['roles'] as List?)?.join(', ') ?? ''}'),
            isThreeLine: true,
            trailing: IconButton(
              icon: const Icon(Icons.edit),
              onPressed: () => _editProfile(auth),
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: ListTile(
            leading: const Icon(Icons.directions_boat, color: Color(0xFF00B4A6)),
            title: const Text('Add New Vessel / Boat'),
            subtitle: const Text('Register a BOAT or VALLAM under your account'),
            trailing: const Icon(Icons.add),
            onTap: _addVessel,
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: _loadingSub
                ? const Center(child: CircularProgressIndicator())
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Subscription & Referral', style: TextStyle(fontWeight: FontWeight.bold)),
                      const SizedBox(height: 8),
                      Text('Referral Code: ${_subAccount?['referralCode'] ?? 'N/A'}'),
                      Text('Active Subscriptions: ${(_subAccount?['subscriptions'] as List?)?.length ?? 0}'),
                    ],
                  ),
          ),
        ),
        const SizedBox(height: 24),
        FilledButton.icon(
          style: FilledButton.styleFrom(backgroundColor: const Color(0xFFD4183D)),
          onPressed: () => auth.logout(),
          icon: const Icon(Icons.logout),
          label: const Text('Sign Out'),
        ),
      ],
    );
  }
}
