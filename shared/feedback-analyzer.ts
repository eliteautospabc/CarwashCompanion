import { type CustomerFeedback } from "./schema";

export interface FeedbackAnalysis {
  sentiment: 'positive' | 'negative' | 'neutral';
  confidence: number; // 0-1 scale
  categories: FeedbackCategory[];
  priority: 'urgent' | 'high' | 'medium' | 'low';
  actionItems: ActionItem[];
  keywords: string[];
  summary: string;
}

export interface FeedbackCategory {
  name: string;
  confidence: number;
  relatedKeywords: string[];
}

export interface ActionItem {
  description: string;
  department: 'maintenance' | 'customer_service' | 'management' | 'equipment';
  priority: 'urgent' | 'high' | 'medium' | 'low';
  estimatedHours?: number;
}

export interface FeedbackInsight {
  period: string;
  totalFeedback: number;
  sentimentBreakdown: {
    positive: number;
    negative: number;
    neutral: number;
  };
  topCategories: Array<{ name: string; count: number; trend: 'up' | 'down' | 'stable' }>;
  urgentIssues: number;
  improvementScore: number; // 0-100 scale
  recommendations: string[];
}

/**
 * AI-Powered Feedback Analysis System
 * Automatically categorizes and analyzes customer feedback for actionable insights
 */
export class FeedbackAnalyzer {
  
  // Sentiment analysis keywords and patterns
  private static readonly POSITIVE_KEYWORDS = [
    'excellent', 'amazing', 'great', 'fantastic', 'wonderful', 'perfect', 'love',
    'impressed', 'satisfied', 'happy', 'pleased', 'outstanding', 'superb',
    'brilliant', 'awesome', 'terrific', 'marvelous', 'exceptional', 'incredible',
    'delighted', 'thrilled', 'clean', 'shiny', 'spotless', 'professional',
    'friendly', 'helpful', 'courteous', 'quick', 'fast', 'efficient', 'thorough'
  ];

  private static readonly NEGATIVE_KEYWORDS = [
    'terrible', 'awful', 'horrible', 'disgusting', 'worst', 'hate', 'angry',
    'disappointed', 'unsatisfied', 'poor', 'bad', 'unacceptable', 'shocking',
    'appalling', 'dreadful', 'useless', 'pathetic', 'lousy', 'rude', 'slow',
    'dirty', 'missed', 'incomplete', 'damaged', 'scratched', 'expensive',
    'overpriced', 'long wait', 'waited forever', 'unprofessional', 'careless'
  ];

  private static readonly CATEGORY_PATTERNS = {
    'Service Quality': [
      'staff', 'employee', 'worker', 'service', 'customer service', 'attitude',
      'helpful', 'rude', 'friendly', 'professional', 'unprofessional'
    ],
    'Wash Quality': [
      'clean', 'dirty', 'wash', 'soap', 'rinse', 'spots', 'streaks', 'missed',
      'thorough', 'incomplete', 'quality', 'finish', 'detailing'
    ],
    'Equipment Issues': [
      'machine', 'equipment', 'broken', 'malfunction', 'not working', 'repair',
      'maintenance', 'out of order', 'vacuum', 'dryer', 'brush', 'spray'
    ],
    'Pricing': [
      'price', 'cost', 'expensive', 'cheap', 'value', 'money', 'overpriced',
      'reasonable', 'affordable', 'worth', 'fee', 'charge'
    ],
    'Wait Time': [
      'wait', 'long', 'quick', 'fast', 'slow', 'time', 'delay', 'queue',
      'line', 'busy', 'rush', 'efficiency'
    ],
    'Facilities': [
      'location', 'parking', 'space', 'area', 'building', 'restroom',
      'waiting area', 'facility', 'premises', 'environment'
    ],
    'Damage/Complaints': [
      'damage', 'scratch', 'dent', 'broken', 'cracked', 'complaint',
      'problem', 'issue', 'concern', 'accident', 'mishap'
    ]
  };

  /**
   * Analyze individual feedback for sentiment, categories, and action items
   */
  static analyzeFeedback(feedback: CustomerFeedback): FeedbackAnalysis {
    const text = feedback.feedback.toLowerCase();
    const words = this.tokenize(text);
    
    // Sentiment analysis
    const sentiment = this.analyzeSentiment(words, text);
    
    // Category classification
    const categories = this.classifyCategories(words, text);
    
    // Priority assessment
    const priority = this.assessPriority(sentiment, categories, feedback);
    
    // Action item generation
    const actionItems = this.generateActionItems(categories, sentiment, priority, feedback);
    
    // Keywords extraction
    const keywords = this.extractKeywords(words, text);
    
    // Summary generation
    const summary = this.generateSummary(sentiment, categories, feedback);
    
    return {
      sentiment: sentiment.label,
      confidence: sentiment.confidence,
      categories,
      priority,
      actionItems,
      keywords,
      summary
    };
  }

  /**
   * Analyze multiple feedback entries for insights and trends
   */
  static analyzeInsights(
    feedbackList: CustomerFeedback[],
    period = 'This Month'
  ): FeedbackInsight {
    const analyses = feedbackList.map(feedback => this.analyzeFeedback(feedback));
    
    // Sentiment breakdown
    const sentimentCounts = analyses.reduce(
      (acc, analysis) => {
        acc[analysis.sentiment]++;
        return acc;
      },
      { positive: 0, negative: 0, neutral: 0 }
    );
    
    // Category analysis
    const categoryMap = new Map<string, number>();
    analyses.forEach(analysis => {
      analysis.categories.forEach(category => {
        categoryMap.set(category.name, (categoryMap.get(category.name) || 0) + 1);
      });
    });
    
    const topCategories = Array.from(categoryMap.entries())
      .map(([name, count]) => ({
        name,
        count,
        trend: this.calculateTrend(name) // Simplified trend calculation
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    
    // Urgent issues count
    const urgentIssues = analyses.filter(analysis => analysis.priority === 'urgent').length;
    
    // Improvement score (based on positive sentiment ratio)
    const positiveRatio = sentimentCounts.positive / feedbackList.length;
    const improvementScore = Math.round(positiveRatio * 100);
    
    // Generate recommendations
    const recommendations = this.generateRecommendations(
      sentimentCounts,
      topCategories,
      urgentIssues,
      feedbackList.length
    );
    
    return {
      period,
      totalFeedback: feedbackList.length,
      sentimentBreakdown: sentimentCounts,
      topCategories,
      urgentIssues,
      improvementScore,
      recommendations
    };
  }

  /**
   * Tokenize text into words and clean them
   */
  private static tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2);
  }

  /**
   * Analyze sentiment using keyword matching and context
   */
  private static analyzeSentiment(words: string[], text: string): { label: 'positive' | 'negative' | 'neutral', confidence: number } {
    let positiveScore = 0;
    let negativeScore = 0;
    
    // Count positive and negative keywords
    words.forEach(word => {
      if (this.POSITIVE_KEYWORDS.includes(word)) {
        positiveScore += 1;
      }
      if (this.NEGATIVE_KEYWORDS.includes(word)) {
        negativeScore += 1;
      }
    });
    
    // Check for negation patterns
    const negationPatterns = ['not', 'never', 'no', 'nothing', 'none', "wasn't", "isn't", "doesn't"];
    let hasNegation = false;
    for (const pattern of negationPatterns) {
      if (text.includes(pattern)) {
        hasNegation = true;
        break;
      }
    }
    
    // Adjust scores for negation
    if (hasNegation) {
      [positiveScore, negativeScore] = [negativeScore, positiveScore];
    }
    
    // Determine sentiment
    const totalScore = positiveScore + negativeScore;
    if (totalScore === 0) {
      return { label: 'neutral', confidence: 0.5 };
    }
    
    const ratio = positiveScore / totalScore;
    if (ratio > 0.6) {
      return { label: 'positive', confidence: Math.min(0.95, 0.6 + (ratio - 0.6) * 0.5) };
    } else if (ratio < 0.4) {
      return { label: 'negative', confidence: Math.min(0.95, 0.6 + (0.4 - ratio) * 0.5) };
    } else {
      return { label: 'neutral', confidence: 0.6 };
    }
  }

  /**
   * Classify feedback into categories
   */
  private static classifyCategories(words: string[], text: string): FeedbackCategory[] {
    const categories: FeedbackCategory[] = [];
    
    Object.entries(this.CATEGORY_PATTERNS).forEach(([categoryName, patterns]) => {
      let matches = 0;
      const foundKeywords: string[] = [];
      
      patterns.forEach(pattern => {
        if (text.includes(pattern.toLowerCase())) {
          matches++;
          foundKeywords.push(pattern);
        }
      });
      
      // Also check individual words
      words.forEach(word => {
        patterns.forEach(pattern => {
          if (pattern.toLowerCase().includes(word) || word.includes(pattern.toLowerCase().split(' ')[0])) {
            if (!foundKeywords.includes(pattern)) {
              matches++;
              foundKeywords.push(pattern);
            }
          }
        });
      });
      
      if (matches > 0) {
        const confidence = Math.min(0.95, matches * 0.2 + 0.3);
        categories.push({
          name: categoryName,
          confidence,
          relatedKeywords: foundKeywords.slice(0, 3) // Top 3 matches
        });
      }
    });
    
    return categories.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Assess priority level based on sentiment and categories
   */
  private static assessPriority(
    sentiment: { label: 'positive' | 'negative' | 'neutral', confidence: number },
    categories: FeedbackCategory[],
    feedback: CustomerFeedback
  ): 'urgent' | 'high' | 'medium' | 'low' {
    // Check for damage/complaint category
    const hasDamageComplaint = categories.some(cat => 
      cat.name === 'Damage/Complaints' && cat.confidence > 0.6
    );
    
    if (hasDamageComplaint && sentiment.label === 'negative') {
      return 'urgent';
    }
    
    if (sentiment.label === 'negative' && sentiment.confidence > 0.8) {
      return 'high';
    }
    
    // Check for equipment issues
    const hasEquipmentIssue = categories.some(cat => 
      cat.name === 'Equipment Issues' && cat.confidence > 0.7
    );
    
    if (hasEquipmentIssue) {
      return sentiment.label === 'negative' ? 'high' : 'medium';
    }
    
    if (sentiment.label === 'negative') {
      return 'medium';
    }
    
    return 'low';
  }

  /**
   * Generate actionable items based on analysis
   */
  private static generateActionItems(
    categories: FeedbackCategory[],
    sentiment: { label: 'positive' | 'negative' | 'neutral', confidence: number },
    priority: 'urgent' | 'high' | 'medium' | 'low',
    feedback: CustomerFeedback
  ): ActionItem[] {
    const actionItems: ActionItem[] = [];
    
    categories.forEach(category => {
      switch (category.name) {
        case 'Service Quality':
          if (sentiment.label === 'negative') {
            actionItems.push({
              description: 'Review staff training and customer service protocols',
              department: 'customer_service',
              priority: priority === 'urgent' ? 'high' : priority as any,
              estimatedHours: 4
            });
          }
          break;
          
        case 'Wash Quality':
          if (sentiment.label === 'negative') {
            actionItems.push({
              description: 'Inspect wash process and quality control measures',
              department: 'maintenance',
              priority: priority === 'urgent' ? 'high' : priority as any,
              estimatedHours: 2
            });
          }
          break;
          
        case 'Equipment Issues':
          actionItems.push({
            description: 'Check and service equipment mentioned in feedback',
            department: 'equipment',
            priority: 'high',
            estimatedHours: 6
          });
          break;
          
        case 'Damage/Complaints':
          if (priority === 'urgent') {
            actionItems.push({
              description: 'Immediately investigate damage claim and contact customer',
              department: 'management',
              priority: 'urgent',
              estimatedHours: 1
            });
          }
          break;
          
        case 'Facilities':
          if (sentiment.label === 'negative') {
            actionItems.push({
              description: 'Review and improve facility conditions',
              department: 'maintenance',
              priority: 'medium',
              estimatedHours: 3
            });
          }
          break;
      }
    });
    
    // Always add follow-up for negative feedback
    if (sentiment.label === 'negative' && sentiment.confidence > 0.7) {
      actionItems.push({
        description: 'Follow up with customer to address concerns',
        department: 'customer_service',
        priority: priority === 'urgent' ? 'urgent' : 'high',
        estimatedHours: 0.5
      });
    }
    
    return actionItems;
  }

  /**
   * Extract important keywords from feedback
   */
  private static extractKeywords(words: string[], text: string): string[] {
    const keywords: string[] = [];
    
    // Add category-related keywords
    Object.values(this.CATEGORY_PATTERNS).flat().forEach(pattern => {
      if (text.includes(pattern.toLowerCase())) {
        keywords.push(pattern);
      }
    });
    
    // Add sentiment keywords
    [...this.POSITIVE_KEYWORDS, ...this.NEGATIVE_KEYWORDS].forEach(keyword => {
      if (words.includes(keyword)) {
        keywords.push(keyword);
      }
    });
    
    return [...new Set(keywords)].slice(0, 5); // Unique keywords, max 5
  }

  /**
   * Generate a summary of the feedback analysis
   */
  private static generateSummary(
    sentiment: { label: 'positive' | 'negative' | 'neutral', confidence: number },
    categories: FeedbackCategory[],
    feedback: CustomerFeedback
  ): string {
    const topCategory = categories[0]?.name || 'General';
    const sentimentText = sentiment.label;
    const confidenceText = sentiment.confidence > 0.8 ? 'highly' : 
                          sentiment.confidence > 0.6 ? 'moderately' : 'somewhat';
    
    return `${confidenceText} ${sentimentText} feedback about ${topCategory.toLowerCase()}` +
           (categories.length > 1 ? ` and ${categories.length - 1} other area${categories.length > 2 ? 's' : ''}` : '');
  }

  /**
   * Simple trend calculation (would be enhanced with historical data)
   */
  private static calculateTrend(categoryName: string): 'up' | 'down' | 'stable' {
    // In a real implementation, this would compare with historical data
    // For now, return stable for all categories
    return 'stable';
  }

  /**
   * Generate improvement recommendations
   */
  private static generateRecommendations(
    sentimentCounts: { positive: number; negative: number; neutral: number },
    topCategories: Array<{ name: string; count: number; trend: string }>,
    urgentIssues: number,
    totalFeedback: number
  ): string[] {
    const recommendations: string[] = [];
    const positiveRatio = sentimentCounts.positive / totalFeedback;
    
    if (positiveRatio < 0.6) {
      recommendations.push('Focus on improving overall customer satisfaction through targeted service improvements');
    }
    
    if (urgentIssues > 0) {
      recommendations.push(`Address ${urgentIssues} urgent issue${urgentIssues > 1 ? 's' : ''} immediately to prevent reputation damage`);
    }
    
    if (topCategories.length > 0) {
      const topIssue = topCategories[0];
      recommendations.push(`Pay special attention to ${topIssue.name.toLowerCase()} - mentioned in ${topIssue.count} feedback entries`);
    }
    
    if (sentimentCounts.negative > sentimentCounts.positive) {
      recommendations.push('Consider implementing a customer feedback follow-up system to address concerns proactively');
    }
    
    if (recommendations.length === 0) {
      recommendations.push('Maintain current high standards and continue monitoring customer satisfaction');
    }
    
    return recommendations.slice(0, 4); // Max 4 recommendations
  }
}