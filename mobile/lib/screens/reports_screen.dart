import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/api_client.dart';

class ReportsScreen extends StatefulWidget {
  final String vesselId;
  const ReportsScreen({super.key, required this.vesselId});

  @override
  State<ReportsScreen> createState() => _ReportsScreenState();
}

class _ReportsScreenState extends State<ReportsScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;
  Map<String, dynamic>? _summary;
  List<Map<String, dynamic>> _months = [];
  List<Map<String, dynamic>> _years = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 3, vsync: this);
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
      final year = DateTime.now().year;
      final results = await Future.wait([
        api.get('/reports/vessels/${widget.vesselId}/summary'),
        api.get('/reports/vessels/${widget.vesselId}/monthly?year=$year'),
        api.get('/reports/vessels/${widget.vesselId}/yearly'),
      ]);
      setState(() {
        _summary = results[0] as Map<String, dynamic>;
        _months = ((results[1] as Map<String, dynamic>)['months'] as List).cast<Map<String, dynamic>>();
        _years = ((results[2] as Map<String, dynamic>)['years'] as List).cast<Map<String, dynamic>>();
      });
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_summary == null) return const Center(child: Text('Report unavailable.'));
    return Column(
      children: [
        TabBar(
          controller: _tabs,
          tabs: const [
            Tab(text: 'Summary'),
            Tab(text: 'Monthly'),
            Tab(text: 'Yearly'),
          ],
        ),
        Expanded(
          child: TabBarView(
            controller: _tabs,
            children: [
              ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(_summary!['vesselName']?.toString() ?? '',
                              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                          const SizedBox(height: 8),
                          Text('Trips: ${_summary!['tripCount']}'),
                          Text('Total Fish Sold: ₹${_summary!['totalFishSold']}'),
                          Text('Total Fuel: ₹${_summary!['totalFuel']}'),
                          Text('Total Ration + BETA: ₹${_summary!['totalRation']}'),
                          Text('Total Equipment: ₹${_summary!['totalEquipment']}'),
                          Text('Net Profit After Equipment: ₹${_summary!['netProfitAfterEquipment']}',
                              style: const TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF00B4A6))),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
              _periodList(_months, 'No monthly records.'),
              _periodList(_years, 'No yearly records.'),
            ],
          ),
        ),
      ],
    );
  }

  Widget _periodList(List<Map<String, dynamic>> rows, String emptyMsg) {
    if (rows.isEmpty) return Center(child: Text(emptyMsg));
    return ListView.builder(
      padding: const EdgeInsets.all(12),
      itemCount: rows.length,
      itemBuilder: (_, i) {
        final r = rows[i];
        return Card(
          child: ListTile(
            title: Text('${r['period']} · ${r['tripCount']} trips'),
            subtitle: Text('Fish Sold: ₹${r['fishSold']} | Owner: ₹${r['ownerShare']}'),
            trailing: Text('₹${r['net']}',
                style: const TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF00B4A6))),
          ),
        );
      },
    );
  }
}
