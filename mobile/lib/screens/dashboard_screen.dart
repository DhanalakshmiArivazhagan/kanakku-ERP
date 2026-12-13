import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/api_client.dart';
import '../core/auth_provider.dart';
import 'trips_screen.dart';
import 'crew_payroll_screen.dart';
import 'maintenance_screen.dart';
import 'documents_notifications_screen.dart';
import 'reports_screen.dart';
import 'profile_screen.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  List<Map<String, dynamic>> _vessels = [];
  Map<String, dynamic>? _selectedVessel;
  Map<String, dynamic>? _summary;
  int _tabIndex = 0;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadVessels();
  }

  Future<void> _loadVessels() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = context.read<ApiClient>();
      final list = (await api.get('/vessels') as List).cast<Map<String, dynamic>>();
      setState(() {
        _vessels = list;
        _selectedVessel = list.isNotEmpty ? list.first : null;
      });
      if (_selectedVessel != null) {
        await _loadSummary(_selectedVessel!['id'].toString());
      }
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loadSummary(String vesselId) async {
    try {
      final api = context.read<ApiClient>();
      final s = await api.get('/reports/vessels/$vesselId/summary') as Map<String, dynamic>;
      if (mounted) setState(() => _summary = s);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final vesselId = _selectedVessel?['id']?.toString();

    final pages = [
      _buildHome(auth),
      vesselId != null ? TripsScreen(vessel: _selectedVessel!) : _noVessel(),
      vesselId != null ? CrewPayrollScreen(vesselId: vesselId) : _noVessel(),
      vesselId != null ? MaintenanceScreen(vesselId: vesselId) : _noVessel(),
      vesselId != null ? ReportsScreen(vesselId: vesselId) : _noVessel(),
      DocumentsNotificationsScreen(vesselId: vesselId),
      ProfileScreen(onVesselAdded: _loadVessels),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Text(_selectedVessel?['displayName']?.toString() ?? 'KANAKU ERP'),
        actions: [
          if (_vessels.length > 1)
            DropdownButton<String>(
              value: vesselId,
              underline: const SizedBox(),
              items: _vessels
                  .map((v) => DropdownMenuItem(
                        value: v['id'].toString(),
                        child: Text(v['displayName']?.toString() ?? v['name'].toString()),
                      ))
                  .toList(),
              onChanged: (next) {
                if (next == null) return;
                final v = _vessels.firstWhere((e) => e['id'].toString() == next);
                setState(() => _selectedVessel = v);
                _loadSummary(next);
              },
            ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(child: Text(_error!))
              : pages[_tabIndex],
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        onDestinationSelected: (i) => setState(() => _tabIndex = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.dashboard), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.sailing), label: 'Trips'),
          NavigationDestination(icon: Icon(Icons.groups), label: 'Payroll'),
          NavigationDestination(icon: Icon(Icons.build), label: 'Ops'),
          NavigationDestination(icon: Icon(Icons.bar_chart), label: 'Reports'),
          NavigationDestination(icon: Icon(Icons.notifications), label: 'Alerts'),
          NavigationDestination(icon: Icon(Icons.person), label: 'Profile'),
        ],
      ),
    );
  }

  Widget _noVessel() => const Center(child: Text('No vessels available. Add one from Profile.'));

  Widget _buildHome(AuthProvider auth) {
    return RefreshIndicator(
      onRefresh: _loadVessels,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: ListTile(
              title: Text(auth.user?['displayName']?.toString() ?? 'KANAKU User'),
              subtitle: Text('Role: ${(auth.user?['roles'] as List?)?.join(', ') ?? 'OWNER'}'),
              trailing: const Icon(Icons.verified_user, color: Color(0xFF00B4A6)),
            ),
          ),
          const SizedBox(height: 12),
          if (_summary != null) ...[
            _metricTile('Total Trips', '${_summary!['tripCount'] ?? 0}'),
            _metricTile('Fish Sold', '₹${_summary!['totalFishSold'] ?? 0}'),
            _metricTile('Net After Deductions', '₹${_summary!['totalNet'] ?? 0}'),
            _metricTile('Owner Share', '₹${_summary!['totalOwnerShare'] ?? 0}'),
            _metricTile('Workers Share', '₹${_summary!['totalWorkersShare'] ?? 0}'),
          ],
        ],
      ),
    );
  }

  Widget _metricTile(String label, String value) {
    return Card(
      child: ListTile(
        title: Text(label),
        trailing: Text(value,
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Color(0xFFFF6B35))),
      ),
    );
  }
}
