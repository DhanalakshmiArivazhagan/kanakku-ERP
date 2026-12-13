import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/api_client.dart';

class CrewPayrollScreen extends StatefulWidget {
  final String vesselId;
  const CrewPayrollScreen({super.key, required this.vesselId});

  @override
  State<CrewPayrollScreen> createState() => _CrewPayrollScreenState();
}

class _CrewPayrollScreenState extends State<CrewPayrollScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;
  List<Map<String, dynamic>> _crew = [];
  List<Map<String, dynamic>> _salaries = [];
  String _month = DateTime.now().toIso8601String().substring(0, 7);
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 2, vsync: this);
    _load();
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final api = context.read<ApiClient>();
      final results = await Future.wait([
        api.get('/vessels/${widget.vesselId}/crew'),
        api.get('/vessels/${widget.vesselId}/payroll/salaries?month=$_month'),
      ]);
      setState(() {
        _crew = (results[0] as List).cast<Map<String, dynamic>>();
        _salaries = (results[1] as List).cast<Map<String, dynamic>>();
        _error = null;
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _addCrew() async {
    final nameCtrl = TextEditingController();
    final roleCtrl = TextEditingController(text: 'Fisherman');
    final phoneCtrl = TextEditingController();
    final bankCtrl = TextEditingController();
    final upiCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Crew Member'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Full Name')),
              TextField(controller: roleCtrl, decoration: const InputDecoration(labelText: 'Role')),
              TextField(controller: phoneCtrl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Phone')),
              TextField(controller: bankCtrl, decoration: const InputDecoration(labelText: 'Bank Name')),
              TextField(controller: upiCtrl, decoration: const InputDecoration(labelText: 'UPI ID')),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Save')),
        ],
      ),
    );
    if (ok != true || nameCtrl.text.trim().isEmpty) return;
    try {
      final api = context.read<ApiClient>();
      await api.post('/vessels/${widget.vesselId}/crew', {
        'name': nameCtrl.text.trim(),
        'role': roleCtrl.text.trim().isEmpty ? 'Fisherman' : roleCtrl.text.trim(),
        'phone': phoneCtrl.text.trim(),
        'bank': bankCtrl.text.trim(),
        'upi': upiCtrl.text.trim(),
      });
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  Future<void> _approveSalary(String salaryId) async {
    try {
      final api = context.read<ApiClient>();
      await api.post('/vessels/${widget.vesselId}/payroll/salaries/$salaryId/approve', {});
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) return Center(child: Text(_error!));
    return Column(
      children: [
        TabBar(
          controller: _tabs,
          tabs: const [
            Tab(text: 'Crew'),
            Tab(text: 'Payroll'),
          ],
        ),
        Expanded(
          child: TabBarView(
            controller: _tabs,
            children: [
              Stack(
                children: [
                  RefreshIndicator(
                    onRefresh: _load,
                    child: _crew.isEmpty
                        ? ListView(children: const [SizedBox(height: 120), Center(child: Text('No crew members added yet.'))])
                        : ListView.builder(
                            padding: const EdgeInsets.all(12),
                            itemCount: _crew.length,
                            itemBuilder: (_, i) {
                              final c = _crew[i];
                              return Card(
                                child: ListTile(
                                  title: Text('${c['name']} (${c['role'] ?? 'Crew'})'),
                                  subtitle: Text('${c['bank'] ?? 'Bank N/A'} · •••• ${c['last4'] ?? '----'} · ${c['maskedUpi'] ?? ''}'),
                                ),
                              );
                            },
                          ),
                  ),
                  Positioned(
                    right: 16,
                    bottom: 16,
                    child: FloatingActionButton(
                      onPressed: _addCrew,
                      child: const Icon(Icons.person_add),
                    ),
                  ),
                ],
              ),
              RefreshIndicator(
                onRefresh: _load,
                child: _salaries.isEmpty
                    ? ListView(children: [
                        Padding(
                          padding: const EdgeInsets.all(16),
                          child: Text('Month: $_month (no payroll entries yet)'),
                        ),
                      ])
                    : ListView.builder(
                        padding: const EdgeInsets.all(12),
                        itemCount: _salaries.length,
                        itemBuilder: (_, i) {
                          final s = _salaries[i];
                          final bd = s['breakdown'] as Map<String, dynamic>? ?? {};
                          final frozen = s['frozen'] == true;
                          return Card(
                            child: ListTile(
                              title: Text('${s['crewName']} · ${s['month']}'),
                              subtitle: Text('Net: ₹${bd['net'] ?? 0} | BETA: ₹${bd['beta'] ?? 0} | Remaining: ₹${s['remaining'] ?? 0}'),
                              trailing: frozen
                                  ? const Chip(label: Text('Locked'))
                                  : TextButton(
                                      onPressed: () => _approveSalary(s['id'].toString()),
                                      child: const Text('Approve'),
                                    ),
                            ),
                          );
                        },
                      ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
